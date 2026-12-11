import { DATE_FIELDS, revive } from '../db/backup';
import { db as defaultDb, type PawDb } from '../db/db';
import { DEFAULT_PROFILE } from '../db/defaults';
import { getProfile } from '../db/profile';
import { getSettings } from '../db/settings';
import type { ProfileRow, ProgressRow, RevlogRow, Settings } from '../db/types';
import { mirrorToLocalStorage } from '../lib/prefsMirror';
import {
  groupByDay,
  mergeProfile,
  mergeProgress,
  missingRevlogs,
  newerProgress,
  revlogKey,
} from './merge';

/*
 * Local-first cloud sync. The phone's IndexedDB stays the source the app reads;
 * the cloud keeps a copy that is merged in both directions:
 *
 *   users/{uid}               → RemoteMain (profile, settings, every card's state,
 *                               and a stamp per study day)
 *   users/{uid}/days/{date}   → that day's review history
 *
 * A sync reads 1 document, plus only the days whose stamp differs, and writes
 * only what changed. Nothing is ever deleted except by replaceRemote().
 */

type Json = Record<string, unknown>;

export interface RemoteMain {
  v: 1;
  updatedAt: number;
  profile: ProfileRow;
  settings: Settings | null;
  progress: Json[];
  /** day → stamp of that day's reviews (`count:hash`) */
  days: Record<string, string>;
}

export interface RemoteStore {
  getMain(): Promise<RemoteMain | null>;
  getDay(day: string): Promise<Json[]>;
  /** Write the main document and the given days (and delete `deleteDays`), atomically where possible. */
  write(main: RemoteMain, days: Record<string, Json[]>, deleteDays?: string[]): Promise<void>;
}

export interface SyncResult {
  /** cards and reviews brought down from the cloud */
  pulledCards: number;
  pulledReviews: number;
  /** something was uploaded */
  pushed: boolean;
  /** this device took the cloud's settings (fresh install) */
  adoptedSettings: boolean;
}

/** JSON-safe copy: Dates become ISO strings, undefined fields disappear (Firestore refuses them). */
const toJson = <T>(v: T): Json => JSON.parse(JSON.stringify(v)) as Json;

function serializeRevlog(r: RevlogRow): Json {
  const { id: _id, sessionId: _session, ...rest } = r;
  return toJson(rest);
}

const reviveRevlogs = (rows: Json[]): RevlogRow[] =>
  revive<RevlogRow>(rows, DATE_FIELDS.revlog).map((r) => ({ ...r, sessionId: 0 }));

/** FNV-1a: a short, stable fingerprint of a day's review keys. */
function fnv(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
export function dayStamp(rows: Pick<RevlogRow, 'itemId' | 'review'>[]): string {
  return `${rows.length}:${fnv(rows.map(revlogKey).sort().join('|'))}`;
}

/** Key-sorted JSON so two equal documents always compare equal. */
function canonical(v: unknown): string {
  return JSON.stringify(v, (_k, val: unknown) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Json).sort(([a], [b]) => (a < b ? -1 : 1)))
      : val,
  );
}
const sameMain = (a: RemoteMain, b: RemoteMain | null) =>
  !!b && canonical({ ...a, updatedAt: 0 }) === canonical({ ...b, updatedAt: 0 });

function settingsForCloud(s: Settings): Settings {
  const { key: _key, ...rest } = s as Settings & { key?: string };
  return rest;
}

async function readLocal(db: PawDb) {
  const [progress, revlog, profile, settings] = await Promise.all([
    db.progress.toArray(),
    db.revlog.toArray(),
    getProfile(db),
    getSettings(db),
  ]);
  progress.sort((a, b) => (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));
  return { progress, revlog, profile, settings };
}

function buildMain(
  local: Awaited<ReturnType<typeof readLocal>>,
  days: Record<string, string>,
): RemoteMain {
  return {
    v: 1,
    updatedAt: Date.now(),
    profile: toJson(local.profile) as unknown as ProfileRow,
    settings: toJson(settingsForCloud(local.settings)) as unknown as Settings,
    progress: local.progress.map(toJson),
    days,
  };
}

/** Merge this device with the cloud, both ways. */
export async function syncOnce(store: RemoteStore, db: PawDb = defaultDb): Promise<SyncResult> {
  const remote = await store.getMain();
  const local = await readLocal(db);

  // ── cards: the most recently reviewed copy wins ──
  const remoteProgress = remote ? revive<ProgressRow>(remote.progress, DATE_FIELDS.progress) : [];
  const localById = new Map(local.progress.map((r) => [r.itemId, r]));
  const pullCards = mergeProgress(local.progress, remoteProgress).filter(
    (r) => localById.get(r.itemId) !== r,
  );

  // ── history: union per day, fetching only the days that differ ──
  const remoteDays = remote?.days ?? {};
  const localDays = groupByDay(local.revlog);
  const pullLogs: RevlogRow[] = [];
  const pushDays: Record<string, Json[]> = {};
  const days: Record<string, string> = { ...remoteDays };
  for (const day of new Set([...localDays.keys(), ...Object.keys(remoteDays)])) {
    const mine = localDays.get(day) ?? [];
    const theirStamp = remoteDays[day];
    if (theirStamp && theirStamp === dayStamp(mine)) continue;
    const theirs = theirStamp ? reviveRevlogs(await store.getDay(day)) : [];
    pullLogs.push(...missingRevlogs(mine, theirs));
    const union = [...theirs, ...missingRevlogs(theirs, mine)];
    const stamp = dayStamp(union);
    if (stamp !== theirStamp) {
      pushDays[day] = union.map(serializeRevlog);
      days[day] = stamp;
    }
  }

  // ── settings: a fresh install takes the cloud's ──
  const freshDevice =
    !local.settings.hasSeenWelcome || (local.progress.length === 0 && local.revlog.length === 0);
  const adoptedSettings = !!remote?.settings && freshDevice;

  // ── apply on this device (re-checked inside the transaction: the student may
  //    have answered a card while we were talking to the cloud) ──
  let pulledCards = 0;
  let pulledReviews = 0;
  await db.transaction('rw', [db.progress, db.revlog, db.profile, db.settings], async () => {
    for (const r of pullCards) {
      const cur = await db.progress.get(r.itemId);
      if (!cur || newerProgress(cur, r) === r) {
        await db.progress.put(r);
        pulledCards++;
      }
    }
    if (pullLogs.length) {
      const fresh = missingRevlogs(await db.revlog.toArray(), pullLogs);
      await db.revlog.bulkAdd(fresh.map(({ id: _id, ...r }) => r));
      pulledReviews = fresh.length;
    }
    if (remote) {
      const cur = await getProfile(db);
      await db.profile.put(mergeProfile(cur, { ...DEFAULT_PROFILE, ...remote.profile }));
    }
    if (adoptedSettings && remote?.settings) {
      await db.settings.put({ ...remote.settings, hasSeenWelcome: true, key: 'app' });
    }
  });
  if (adoptedSettings) mirrorToLocalStorage(await getSettings(db));

  // ── upload what the cloud is missing ──
  const main = buildMain(await readLocal(db), days);
  const pushed = !sameMain(main, remote) || Object.keys(pushDays).length > 0;
  if (pushed) await store.write(main, pushDays);
  return { pulledCards, pulledReviews, pushed, adoptedSettings };
}

/** Make the cloud an exact copy of this device (after « Réinitialiser » or an import). */
export async function replaceRemote(store: RemoteStore, db: PawDb = defaultDb): Promise<void> {
  const remote = await store.getMain();
  const local = await readLocal(db);
  const grouped = groupByDay(local.revlog);
  const days: Record<string, string> = {};
  const pushDays: Record<string, Json[]> = {};
  for (const [day, rows] of grouped) {
    days[day] = dayStamp(rows);
    pushDays[day] = rows.map(serializeRevlog);
  }
  const deleteDays = Object.keys(remote?.days ?? {}).filter((d) => !grouped.has(d));
  await store.write(buildMain(local, days), pushDays, deleteDays);
}

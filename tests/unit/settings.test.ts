import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PawDb } from '../../src/db/db';
import { DEFAULT_SETTINGS } from '../../src/db/defaults';
import { getSettings, updateSettings } from '../../src/db/settings';

let db: PawDb;
let n = 0;

beforeEach(async () => {
  db = new PawDb(`test-settings-${++n}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe('settings repository', () => {
  it('returns defaults on a fresh install', async () => {
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);
  });

  it('merges partial updates and persists them', async () => {
    await updateSettings({ theme: 'douceur-pastel' }, db);
    await updateSettings({ newPerDay: 10 }, db);
    const s = await getSettings(db);
    expect(s.theme).toBe('douceur-pastel');
    expect(s.newPerDay).toBe(10);
    expect(s.retention).toBe(0.9);
  });

  it('fills fields added in later versions with their defaults', async () => {
    // simulate an older row missing a field
    const { haptics: _omit, ...old } = DEFAULT_SETTINGS;
    await db.settings.put({ key: 'app', ...old } as never);
    expect((await getSettings(db)).haptics).toBe(true);
  });

  it('mirrors first-paint preferences to localStorage', async () => {
    await updateSettings({ theme: 'douceur-pastel', followSystem: true }, db);
    expect(localStorage.getItem('ps.theme')).toBe('douceur-pastel');
    expect(localStorage.getItem('ps.followSystem')).toBe('1');
  });
});

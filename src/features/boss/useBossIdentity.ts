import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { getProfile } from '../../db/profile';
import { t } from '../../i18n';
import { BOSS_COLORS, bossLook } from './bossRules';

/** The course's boss: always the same name and colour for the same course. */
export function useBossIdentity(deckId: string) {
  return useMemo(() => {
    const look = bossLook(deckId, t.boss.names.length, BOSS_COLORS);
    return { name: t.boss.names[look.name] ?? t.boss.names[0], color: look.color };
  }, [deckId]);
}

/** The profile's achievements (boss results included), or undefined while it loads. */
export function useAchievements(): Record<string, string> | undefined {
  return useLiveQuery(async () => (await getProfile(db)).achievements, []);
}

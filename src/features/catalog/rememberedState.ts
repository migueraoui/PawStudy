import { useCallback, useState } from 'react';

const memory = new Map<string, unknown>();

/** useState that survives leaving the screen (for this app session): search text, filter. */
export function useRememberedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  const set = useCallback(
    (v: T) => {
      memory.set(key, v);
      setValue(v);
    },
    [key],
  );
  return [value, set] as const;
}

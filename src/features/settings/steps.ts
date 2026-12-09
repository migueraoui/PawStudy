const STEP = /^\d+(\.\d+)?[smhd]$/;

/** Parse « 1m 10m » → ['1m', '10m'], or null if any token is invalid. */
export function parseSteps(raw: string): string[] | null {
  const parts = raw
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 6) return null;
  return parts.every((p) => STEP.test(p) && parseFloat(p) > 0) ? parts : null;
}

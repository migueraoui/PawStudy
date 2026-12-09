import { describe, expect, it } from 'vitest';
import { parseSteps } from '../../src/features/settings/steps';

describe('learning steps parser', () => {
  it('accepts minutes, hours and days', () => {
    expect(parseSteps('1m 10m')).toEqual(['1m', '10m']);
    expect(parseSteps(' 30s, 1h;1d ')).toEqual(['30s', '1h', '1d']);
  });
  it('rejects anything else', () => {
    expect(parseSteps('')).toBeNull();
    expect(parseSteps('10')).toBeNull();
    expect(parseSteps('1m abc')).toBeNull();
    expect(parseSteps('0m')).toBeNull();
    expect(parseSteps('1m 2m 3m 4m 5m 6m 7m')).toBeNull();
  });
});

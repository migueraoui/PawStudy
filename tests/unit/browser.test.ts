import { describe, expect, it } from 'vitest';
import { browserName, isSamsungInternet } from '../../src/lib/twa';

const UA = {
  samsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  chrome:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  edge: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36 EdgA/143.0.0.0',
  firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0',
  safari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
};

describe('browserName', () => {
  it('names the browser the app runs in, Samsung Internet before the Chrome it embeds', () => {
    expect(browserName(UA.samsung)).toBe('Samsung Internet 28');
    expect(browserName(UA.chrome)).toBe('Chrome 143');
    expect(browserName(UA.edge)).toBe('Edge 143');
    expect(browserName(UA.firefox)).toBe('Firefox 145');
    expect(browserName(UA.safari)).toBe('Safari 18');
    expect(browserName('curl/8')).toBeNull();
  });

  it('spots Samsung Internet, which darkens pages in dark mode', () => {
    expect(isSamsungInternet(UA.samsung)).toBe(true);
    expect(isSamsungInternet(UA.chrome)).toBe(false);
  });
});

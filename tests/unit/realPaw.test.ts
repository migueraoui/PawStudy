import { describe, expect, it } from 'vitest';
import { PAW_SYMBOL_ID, pawSpriteSvg, pawStampSvg } from '../../src/ui/realPaw';

const parse = (markup: string) =>
  new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;

describe('tap paw', () => {
  it('draws one paw symbol: fur, four toe pads, a main pad and a heart', () => {
    const sprite = parse(pawSpriteSvg());
    expect(sprite.nodeName).toBe('svg');
    expect(sprite.querySelector('parsererror')).toBeNull();
    const symbol = sprite.querySelector(`symbol#${PAW_SYMBOL_ID}`);
    expect(symbol).not.toBeNull();
    const pads = symbol?.querySelector('.tap-paw-pads');
    expect(pads?.querySelectorAll('ellipse')).toHaveLength(4);
    expect(pads?.querySelectorAll('path')).toHaveLength(1);
    // a heart in the middle of the main pad
    expect(symbol?.querySelectorAll('.tap-paw-heart')).toHaveLength(1);
    // fur strands, in four tones
    for (const tone of ['tip', 'dark', 'mid', 'light']) {
      const d = symbol?.querySelector(`.tap-paw-hair-${tone}`)?.getAttribute('d') ?? '';
      expect(d.split('M').length, tone).toBeGreaterThan(20);
    }
  });

  it('points every fill at a gradient of the sprite', () => {
    const sprite = parse(pawSpriteSvg());
    const ids = new Set([...sprite.querySelectorAll('radialGradient')].map((g) => g.id));
    const refs = [...sprite.querySelectorAll('[fill^="url("]')].map((el) =>
      el.getAttribute('fill')?.slice(5, -1),
    );
    expect(refs.length).toBeGreaterThanOrEqual(3);
    for (const ref of refs) expect(ids.has(ref ?? '')).toBe(true);
  });

  it('is the same paw on every load', () => {
    expect(pawSpriteSvg()).toBe(pawSpriteSvg());
  });

  it('stamps are a light <use> of the symbol', () => {
    const stamp = parse(pawStampSvg());
    expect(stamp.querySelector('use')?.getAttribute('href')).toBe(`#${PAW_SYMBOL_ID}`);
    expect(pawStampSvg().length).toBeLessThan(200);
  });
});

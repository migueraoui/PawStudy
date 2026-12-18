import { describe, expect, it } from 'vitest';
import { pawStickerSvg } from '../../src/ui/pawSticker';

const parse = (markup: string) =>
  new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;

describe('tap sticker paw', () => {
  it('is well-formed SVG with four toe beans, a pad and a heart', () => {
    const svg = parse(pawStickerSvg(0));
    expect(svg.nodeName).toBe('svg');
    expect(svg.querySelector('parsererror')).toBeNull();
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    const beans = svg.querySelector('g[fill^="url("]');
    expect(beans?.querySelectorAll('ellipse')).toHaveLength(4);
    expect(svg.querySelectorAll('.heart')).toHaveLength(1);
    expect(svg.querySelectorAll('.outline, .sticker')).toHaveLength(2);
  });

  it('gives every pooled sticker its own gradient id', () => {
    const ids = [0, 1, 2].map((i) => {
      const svg = parse(pawStickerSvg(i));
      const id = svg.querySelector('radialGradient')?.getAttribute('id');
      expect(svg.querySelector('g[fill^="url("]')?.getAttribute('fill')).toBe(`url(#${id})`);
      return id;
    });
    expect(new Set(ids).size).toBe(3);
  });
});

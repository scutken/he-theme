import test from 'node:test';
import assert from 'node:assert/strict';
import { parseColor, toRgba, toHex, mixColors, mixColorsOklab, withAlpha, readableOn } from '../src/color.js';

test('parseColor supports hex, rgb/rgba, transparent, and object inputs', () => {
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseColor('#b91c1c'), { r: 185, g: 28, b: 28, a: 1 });
  assert.deepEqual(parseColor('#00000080'), { r: 0, g: 0, b: 0, a: 128 / 255 });
  assert.deepEqual(parseColor('rgba(10, 20, 30, 0.5)'), { r: 10, g: 20, b: 30, a: 0.5 });
  assert.deepEqual(parseColor('transparent'), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(parseColor({ r: 1, g: 2, b: 3 }), { r: 1, g: 2, b: 3, a: 1 });
});

test('mixColors, withAlpha, and toHex produce valid strings', () => {
  assert.equal(mixColors('#000000', '#ffffff', 0.5), 'rgba(128, 128, 128, 1)');
  assert.equal(mixColors('#ff0000', '#0000ff', 0.25), 'rgba(64, 0, 191, 1)');
  assert.equal(withAlpha('#b91c1c', 0.15), 'rgba(185, 28, 28, 0.15)');
  assert.equal(toRgba({ r: 300, g: -5, b: 10, a: 1.5 }), 'rgba(255, 0, 10, 1)');
  assert.equal(toHex('rgb(233, 187, 78)'), '#e9bb4e');
});

test('mixColorsOklab preserves endpoints and interpolates smoothly in midpoint', () => {
  assert.equal(mixColorsOklab('#e9bb4e', '#8fce95', 0), '#e9bb4e');
  assert.equal(mixColorsOklab('#e9bb4e', '#8fce95', 1), '#8fce95');
  const mid = mixColorsOklab('#e9bb4e', '#8fce95', 0.5);
  assert.match(mid, /^#[0-9a-f]{6}$/i);
  assert.notEqual(mid, '#e9bb4e');
  assert.notEqual(mid, '#8fce95');
});

test('readableOn chooses dark text for light backgrounds and white text for dark backgrounds', () => {
  assert.equal(readableOn('#E8E8E8'), '#1c1917');
  assert.equal(readableOn('#E9BB4E'), '#1c1917');
  assert.equal(readableOn('#A3D5E0'), '#1c1917');
  assert.equal(readableOn('#b91c1c'), '#ffffff');
  assert.equal(readableOn('#111827'), '#ffffff');
  assert.equal(readableOn('#1e40af'), '#ffffff');
});

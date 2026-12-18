import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIC_PALETTES, SOLAR_TERM_THEMES, ALL_SPECIAL_PALETTES } from '../src/presets.js';
import { TEXTURE_IDS } from '../src/textures.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

test('built CSS files exist and include @property, progressive OKLCH micro-tint, and ZeoSeven fonts.css', () => {
  for (const name of ['tokens.css', 'ui.css', 'fonts.css', 'index.css']) {
    const filePath = path.join(distDir, name);
    assert.equal(fs.existsSync(filePath), true, `${name} should exist`);
  }
  const tokensCss = fs.readFileSync(path.join(distDir, 'tokens.css'), 'utf8');
  assert.match(tokensCss, /@property --he-swatch/);
  assert.match(tokensCss, /@supports \(color: color-mix\(in oklch, red, blue\)\)/);
  assert.match(tokensCss, /\[data-he-deep-dark="true"\]/);
  assert.match(tokensCss, /--he-font-body:.*"LXGW WenKai"/);
  assert.match(tokensCss, /--he-font-mono:.*"Maple Mono NF CN"/);

  const fontsCss = fs.readFileSync(path.join(distDir, 'fonts.css'), 'utf8');
  assert.match(fontsCss, /fontsapi\.zeoseven\.com\/292\/main\/result\.css/);
  assert.match(fontsCss, /fontsapi\.zeoseven\.com\/442\/main\/result\.css/);
  assert.doesNotMatch(fontsCss, /fonts\.googleapis\.com/i);
});

test('tokens.css contains all 3 textures, 8 static palettes (+ legacy aliases), 24 solar terms, and special palettes', () => {
  const tokensCss = fs.readFileSync(path.join(distDir, 'tokens.css'), 'utf8');

  for (const tex of TEXTURE_IDS) {
    assert.match(tokensCss, new RegExp(`\\[data-he-texture="${tex}"\\]`));
    assert.match(tokensCss, new RegExp(`\\[data-he-texture="${tex}"\\]\\[data-he-mode="dark"\\]`));
  }

  for (const p of [...STATIC_PALETTES, ...ALL_SPECIAL_PALETTES]) {
    assert.match(tokensCss, new RegExp(`\\[data-he-palette="${p.id}"\\]`));
    assert.match(tokensCss, new RegExp(`\\[data-he-palette="${p.id}"\\]\\[data-he-mode="dark"\\]`));
  }

  for (const legacyId of ['default', 'red', 'gold', 'cyan']) {
    assert.match(tokensCss, new RegExp(`\\[data-he-palette="${legacyId}"\\]`));
  }

  for (const meta of Object.values(SOLAR_TERM_THEMES)) {
    const id = `solar-${meta.slug}`;
    assert.match(tokensCss, new RegExp(`\\[data-he-palette="${id}"\\]`));
    assert.match(tokensCss, new RegExp(`\\[data-he-palette="${id}"\\]\\[data-he-mode="dark"\\]`));
  }
});

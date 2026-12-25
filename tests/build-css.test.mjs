import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIC_PALETTES, SOLAR_TERM_THEMES, ALL_SPECIAL_PALETTES, resolvePaletteConfig } from '../src/presets.js';
import { TEXTURE_IDS, TEXTURE_PRESETS } from '../src/textures.js';
import { compositeOver, contrastRatio, mixColorsOklab, withAlpha } from '../src/color.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

test('built CSS files exist and include runtime.css, @property, OKLCH micro-tint, and system font stacks', () => {
  for (const name of ['tokens.css', 'runtime.css', 'ui.css', 'index.css']) {
    const filePath = path.join(distDir, name);
    assert.equal(fs.existsSync(filePath), true, `${name} should exist`);
  }
  assert.equal(fs.existsSync(path.join(distDir, 'fonts.css')), false, 'fonts.css should not be shipped');

  const tokensCss = fs.readFileSync(path.join(distDir, 'tokens.css'), 'utf8');
  assert.match(tokensCss, /@property --he-swatch/);
  assert.match(tokensCss, /@supports \(color: color-mix\(in oklch, red, blue\)\)/);
  assert.match(tokensCss, /\[data-he-deep-dark="true"\]/);
  assert.match(tokensCss, /--he-font-body:.*"PingFang SC"/);
  assert.match(tokensCss, /--he-font-display:.*"Kaiti SC"/);
  assert.match(tokensCss, /--he-font-mono:.*ui-monospace/);
  assert.doesNotMatch(tokensCss, /fontsapi\.zeoseven\.com|LXGW WenKai|Maple Mono/i);

  const runtimeCss = fs.readFileSync(path.join(distDir, 'runtime.css'), 'utf8');
  assert.match(runtimeCss, /@property --he-swatch/);
  assert.match(runtimeCss, /--he-bg:/);
  assert.doesNotMatch(runtimeCss, /\[data-he-palette=/);
  assert.ok(Buffer.byteLength(runtimeCss) < 4096, 'runtime.css should stay lightweight (< 4 KB)');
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

test('tokens.css --he-seal-text passes WCAG AA across paper, porcelain, and seal effective backgrounds', () => {
  const tokensCss = fs.readFileSync(path.join(distDir, 'tokens.css'), 'utf8');
  const axis3Start = tokensCss.indexOf('/* === 轴 3：色彩层');
  assert.ok(axis3Start >= 0, 'axis 3 marker not found');
  const extract = (id, isDark) => {
    const sel = isDark
      ? `[data-he-palette="${id}"][data-he-mode="dark"]`
      : `[data-he-palette="${id}"], [data-he-theme="${id}"]`;
    const idx = tokensCss.indexOf(sel, axis3Start);
    assert.ok(idx >= 0, `selector not found: ${sel}`);
    const blockEnd = tokensCss.indexOf('}', idx);
    const block = tokensCss.slice(idx, blockEnd);
    const sealText = block.match(/--he-seal-text:\s*([^;]+);/)?.[1]?.trim();
    const sealSoft = block.match(/--he-seal-soft:\s*([^;]+);/)?.[1]?.trim();
    assert.ok(sealText && sealSoft, `missing seal tokens for ${id} dark=${isDark}`);
    return { sealText, sealSoft };
  };

  for (const p of [...STATIC_PALETTES, ...ALL_SPECIAL_PALETTES]) {
    for (const isDark of [false, true]) {
      const pal = resolvePaletteConfig(p.id, { isDark });
      const { sealText, sealSoft } = extract(p.id, isDark);
      for (const tex of Object.values(TEXTURE_PRESETS)) {
        const modeSpec = isDark ? tex.dark : tex.light;
        const toneKey = tex.absorbsTone && modeSpec.tones[pal.tone] ? pal.tone : 'neutral';
        const surface = isDark && pal.deepDark && modeSpec.deepDark ? modeSpec.deepDark : modeSpec.tones[toneKey];
        const bgMix = isDark && pal.deepDark && modeSpec.deepDark ? 0 : isDark ? tex.bgMix.dark : tex.bgMix.light;
        const surfMix = isDark && pal.deepDark && modeSpec.deepDark ? 0 : isDark ? tex.surfaceMix.dark : tex.surfaceMix.light;
        const alpha = isDark ? tex.surfaceAlpha.dark : tex.surfaceAlpha.light;
        const ground = bgMix > 0 ? mixColorsOklab(surface.groundBg, pal.swatch, bgMix) : surface.groundBg;
        const panel = surfMix > 0 ? mixColorsOklab(surface.panelBg, pal.swatch, surfMix) : surface.panelBg;
        const effPanel = alpha < 1 ? compositeOver(withAlpha(panel, alpha), ground) : panel;
        const softBg = compositeOver(sealSoft, effPanel);
        assert.ok(
          contrastRatio(sealText, effPanel) >= 4.5 && contrastRatio(sealText, softBg) >= 4.5,
          `${p.id} dark=${isDark} tex=${tex.id} failed seal-text AA`
        );
      }
    }
  }
});

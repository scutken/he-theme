import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  STATIC_PALETTES,
  SOLAR_TERM_THEMES,
  ALL_SPECIAL_PALETTES,
  LEGACY_PALETTE_ALIASES,
  resolvePaletteConfig,
} from '../src/presets.js';
import { TEXTURE_PRESETS, TONE_IDS } from '../src/textures.js';
import { computeModeTokens, computeTextureTokens, computePaletteTokens } from '../src/tokens.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const uiCssPath = path.join(rootDir, 'src', 'styles', 'ui.css');

function formatDeclarations(tokens, indent = '  ') {
  return Object.entries(tokens)
    .map(([key, value]) => `${indent}${key}: ${value};`)
    .join('\n');
}

function renderRule(selector, tokens, extraLines = [], indent = '') {
  const innerIndent = `${indent}  `;
  const lines = [
    ...extraLines.map((line) => `${innerIndent}${line}`),
    formatDeclarations(tokens, innerIndent),
  ];
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

function darkSelfAndDesc(attrSel) {
  return [
    `${attrSel}[data-he-mode="dark"]`,
    `${attrSel}.dark`,
    `[data-he-mode="dark"] ${attrSel}:not([data-he-mode="light"])`,
    `.dark ${attrSel}:not([data-he-mode="light"])`,
  ].join(', ');
}

function buildTokensCss() {
  const chunks = [
    '/**',
    ' * @heshe/theme — 三轴正交静态变量表（明暗 × 质感 × 色彩，按 docs/visual-spec.md 自动生成）',
    ' * 锚点色（swatch / primary / ink / seal）均为手工 AA 校准实值；',
    ' * 支持纯 CSS 零 JS 用法，现代内核（Chrome 111+ / uTools 8.0.2 Chromium 132）启用 OKLCH 画布微染与 @property 渐变缓动。',
    ' */',
    '',
  ];

  // 0. @property 注册颜色自定义属性，使顶角时令光晕与背景支持平滑变色
  chunks.push('/* === @property 颜色过渡注册 === */');
  for (const [name, initial] of [
    ['--he-swatch', '#72B2BE'],
    ['--he-primary', '#2E6F7D'],
    ['--he-ink', '#235966'],
    ['--he-seal', '#C4473A'],
    ['--he-bg', '#F2F5F2'],
    ['--he-aura', 'rgba(114, 178, 190, 0.15)'],
  ]) {
    chunks.push(`@property ${name} {\n  syntax: "<color>";\n  inherits: true;\n  initial-value: ${initial};\n}`);
  }
  chunks.push('');

  // === 轴 1：明暗默认层（默认：天青 + 笺纸） ===
  const defaultLightPalette = resolvePaletteConfig('tianqing', { isDark: false });
  const defaultDarkPalette = resolvePaletteConfig('tianqing', { isDark: true });

  const rootLight = {
    ...computeModeTokens(false),
    ...computeTextureTokens('paper', false, defaultLightPalette.tone),
    ...computePaletteTokens(defaultLightPalette, false),
  };
  const rootDark = {
    ...computeModeTokens(true),
    ...computeTextureTokens('paper', true, defaultDarkPalette.tone),
    ...computePaletteTokens(defaultDarkPalette, true),
  };

  chunks.push('/* === 轴 1：明暗默认层（默认：天青 + 笺纸） === */');
  chunks.push(renderRule(':root, [data-he-mode="light"]', rootLight, ['color-scheme: light;']));
  chunks.push('');
  chunks.push('@media (prefers-color-scheme: dark) {');
  chunks.push(
    renderRule(':root:not([data-he-mode="light"])', rootDark, ['color-scheme: dark;'], '  ')
  );
  chunks.push('}');
  chunks.push('');
  chunks.push(
    renderRule(
      ':root[data-he-mode="dark"], :root.dark, [data-he-mode="dark"], .dark',
      rootDark,
      ['color-scheme: dark;']
    )
  );
  chunks.push('');

  // === 轴 2：质感 × 明暗 × 色温 ===
  chunks.push('/* === 轴 2：质感层（paper 笺纸 / porcelain 瓷釉 / seal 墨印） === */');
  for (const tex of Object.values(TEXTURE_PRESETS)) {
    const baseLight = computeTextureTokens(tex.id, false, 'neutral');
    const baseDark = computeTextureTokens(tex.id, true, 'neutral');

    chunks.push(`/* 质感：${tex.name} (${tex.id}) */`);
    chunks.push(renderRule(`[data-he-texture="${tex.id}"]`, baseLight));
    chunks.push('@media (prefers-color-scheme: dark) {');
    chunks.push(
      renderRule(`[data-he-texture="${tex.id}"]:not([data-he-mode="light"])`, baseDark, [], '  ')
    );
    chunks.push('}');
    chunks.push(renderRule(darkSelfAndDesc(`[data-he-texture="${tex.id}"]`), baseDark));

    if (tex.absorbsTone) {
      for (const tone of TONE_IDS) {
        if (tone === 'neutral') continue;
        const toneLight = computeTextureTokens(tex.id, false, tone);
        const toneDark = computeTextureTokens(tex.id, true, tone);
        const pickDiff = (a, b) =>
          Object.fromEntries(Object.entries(a).filter(([k, v]) => b[k] !== v));
        const lightDiff = pickDiff(toneLight, baseLight);
        const darkDiff = pickDiff(toneDark, baseDark);

        const toneSel = `[data-he-texture="${tex.id}"][data-he-tone="${tone}"]`;
        chunks.push(renderRule(toneSel, lightDiff));
        chunks.push('@media (prefers-color-scheme: dark) {');
        chunks.push(renderRule(`${toneSel}:not([data-he-mode="light"])`, darkDiff, [], '  '));
        chunks.push('}');
        chunks.push(renderRule(darkSelfAndDesc(toneSel), darkDiff));
      }
    }
    chunks.push('');
  }

  // 现代内核渐进增强：使用 OKLCH color-mix 对 paper / porcelain 做画布与表面微染（seal 为 0%）
  chunks.push('/* === 现代内核 OKLCH 质感微染（uTools 8.0.2 Chromium 132 / Chrome 111+） === */');
  chunks.push('@supports (color: color-mix(in oklch, red, blue)) {');
  chunks.push(
    renderRule(
      ':root, [data-he-texture="paper"], [data-he-texture="porcelain"]',
      {
        '--he-bg': 'color-mix(in oklch, var(--he-ground-bg), var(--he-swatch) var(--he-bg-mix))',
        '--he-panel-bg': 'color-mix(in oklch, var(--he-panel-base-bg), var(--he-swatch) var(--he-surface-mix))',
        '--he-header-bg': 'color-mix(in oklch, var(--he-header-base-bg), var(--he-swatch) var(--he-surface-mix))',
        '--he-surface-bg': 'color-mix(in oklch, var(--he-surface-base-bg), var(--he-swatch) var(--he-surface-mix))',
      },
      [],
      '  '
    )
  );
  chunks.push(
    renderRule(
      '[data-he-texture="seal"]',
      {
        '--he-bg': 'var(--he-ground-bg)',
        '--he-panel-bg': 'var(--he-panel-base-bg)',
        '--he-header-bg': 'var(--he-header-base-bg)',
        '--he-surface-bg': 'var(--he-surface-base-bg)',
      },
      [],
      '  '
    )
  );
  chunks.push('}');
  chunks.push('');

  // 水墨暗色极夜玄黑特例（deepDark）
  chunks.push('/* === 水墨暗色极夜玄黑（deepDark） === */');
  chunks.push(
    renderRule(
      '[data-he-deep-dark="true"], [data-he-palette="ink"][data-he-mode="dark"], [data-he-palette="ink"].dark, [data-he-mode="dark"] [data-he-palette="ink"]:not([data-he-mode="light"])',
      {
        '--he-ground-bg': '#0C0D0F',
        '--he-panel-base-bg': '#141619',
        '--he-header-base-bg': '#111316',
        '--he-surface-base-bg': '#141619',
        '--he-bg': '#0C0D0F',
        '--he-panel-bg': '#141619',
        '--he-header-bg': '#111316',
        '--he-surface-bg': '#141619',
      }
    )
  );
  chunks.push('');

  // === 轴 3：色彩 × 明暗（8 静态 + 24 节气 + 4 节日 + 2 隐藏雅色） ===
  const legacyByCanonical = {};
  for (const [legacy, canonical] of Object.entries(LEGACY_PALETTE_ALIASES)) {
    if (legacy === canonical) continue;
    legacyByCanonical[canonical] = legacyByCanonical[canonical] || [];
    legacyByCanonical[canonical].push(legacy);
  }

  const allPalettes = [
    ...STATIC_PALETTES.map((t) => ({ id: t.id, label: t.name })),
    ...Object.entries(SOLAR_TERM_THEMES).map(([, meta]) => ({
      id: `solar-${meta.slug}`,
      label: meta.name,
    })),
    ...ALL_SPECIAL_PALETTES.map((t) => ({ id: t.id, label: t.name })),
  ];

  chunks.push('/* === 轴 3：色彩层（8 静态传统色 + 24 节气 + 节日/雅色扩展，兼容旧 ID） === */');
  for (const { id, label } of allPalettes) {
    const lightPalette = resolvePaletteConfig(id, { isDark: false });
    const darkPalette = resolvePaletteConfig(id, { isDark: true });
    const lightTokens = computePaletteTokens(lightPalette, false);
    const darkTokens = computePaletteTokens(darkPalette, true);

    const idsForSel = [id, ...(legacyByCanonical[id] || [])];
    const attrSelectors = idsForSel.flatMap((key) => [
      `[data-he-palette="${key}"]`,
      `[data-he-theme="${key}"]`,
    ]);

    const selLight = attrSelectors.join(', ');
    const selAutoDark = attrSelectors.map((s) => `${s}:not([data-he-mode="light"])`).join(', ');
    const selDark = attrSelectors.map((s) => darkSelfAndDesc(s)).join(', ');

    chunks.push(`/* ${label} (${id}) */`);
    chunks.push(renderRule(selLight, lightTokens));
    chunks.push('@media (prefers-color-scheme: dark) {');
    chunks.push(renderRule(selAutoDark, darkTokens, [], '  '));
    chunks.push('}');
    chunks.push(renderRule(selDark, darkTokens));
    chunks.push('');
  }

  return chunks.join('\n');
}

fs.mkdirSync(distDir, { recursive: true });

const tokensCss = buildTokensCss();
const uiCss = fs.readFileSync(uiCssPath, 'utf8');
const combinedCss = `${tokensCss}\n${uiCss}`;

fs.writeFileSync(path.join(distDir, 'tokens.css'), tokensCss, 'utf8');
fs.writeFileSync(path.join(distDir, 'ui.css'), uiCss, 'utf8');
fs.writeFileSync(path.join(distDir, 'index.css'), combinedCss, 'utf8');

console.log(
  `[he-theme] Built dist/tokens.css (${(Buffer.byteLength(tokensCss) / 1024).toFixed(1)} KB), ` +
    `dist/ui.css (${(Buffer.byteLength(uiCss) / 1024).toFixed(1)} KB), ` +
    `dist/index.css (${(Buffer.byteLength(combinedCss) / 1024).toFixed(1)} KB)`
);

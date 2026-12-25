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
import { compositeOver, ensureContrast, mixColorsOklab, withAlpha } from '../src/color.js';
import { computeModeTokens, computeTextureTokens, computePaletteTokens } from '../src/tokens.js';

function calibrateSealTextAcrossTextures(palette, tokens, isDark) {
  let sealText = tokens['--he-seal-text'];
  const sealSoft = tokens['--he-seal-soft'];
  const swatch = palette.swatch || palette.fill || palette.primaryColor;
  const goal = isDark ? '#ffffff' : '#121110';

  for (const tex of Object.values(TEXTURE_PRESETS)) {
    const modeSpec = isDark ? tex.dark : tex.light;
    const toneKey = tex.absorbsTone && modeSpec.tones[palette.tone] ? palette.tone : 'neutral';
    const useDeepDark = Boolean(isDark && palette.deepDark && modeSpec.deepDark);
    const surface = useDeepDark ? modeSpec.deepDark : modeSpec.tones[toneKey];
    const bgMix = useDeepDark ? 0 : isDark ? tex.bgMix.dark : tex.bgMix.light;
    const surfaceMix = useDeepDark ? 0 : isDark ? tex.surfaceMix.dark : tex.surfaceMix.light;
    const surfaceAlpha = isDark ? tex.surfaceAlpha.dark : tex.surfaceAlpha.light;
    const resolvedBg = bgMix > 0 ? mixColorsOklab(surface.groundBg, swatch, bgMix) : surface.groundBg;
    const opaquePanel = surfaceMix > 0 ? mixColorsOklab(surface.panelBg, swatch, surfaceMix) : surface.panelBg;
    const effectivePanel =
      surfaceAlpha < 1 ? compositeOver(withAlpha(opaquePanel, surfaceAlpha), resolvedBg) : opaquePanel;
    const sealSoftBg = compositeOver(sealSoft, effectivePanel);
    sealText = ensureContrast(sealText, effectivePanel, 4.6, goal);
    sealText = ensureContrast(sealText, sealSoftBg, 4.6, goal);
  }
  return sealText;
}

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
    ' * @heshe/theme — 三轴正交静态变量表（明暗 × 质感 × 色彩，自动生成）',
    ' * 锚点色（swatch / primary / ink / seal）均为手工 AA 校准实值；',
    ' * 质感三档：宣笺（paper）/ 瓷釉（porcelain）/ 墨印（seal）；',
    ' * 支持纯 CSS 零 JS 用法，现代内核（Chrome 111+ / uTools 8.0.2 Chromium 132）启用 OKLCH 微染、半透瓷釉与 @property 渐变缓动。',
    ' */',
    '',
  ];

  // 0. @property 注册颜色自定义属性，使顶角时令光晕与背景支持平滑变色
  chunks.push('/* === @property 颜色过渡注册 === */');
  for (const [name, initial] of [
    ['--he-swatch', '#72B2BE'],
    ['--he-primary', '#2E6F7D'],
    ['--he-ink', '#235966'],
    ['--he-seal', '#8C6848'],
    ['--he-bg', '#E6EEEA'],
    ['--he-aura', 'rgba(114, 178, 190, 0.18)'],
  ]) {
    chunks.push(`@property ${name} {\n  syntax: "<color>";\n  inherits: true;\n  initial-value: ${initial};\n}`);
  }
  chunks.push('');

  // === 轴 1：明暗默认层（默认：天青 + 宣笺） ===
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

  chunks.push('/* === 轴 1：明暗默认层（默认：天青 + 宣笺） === */');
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
  chunks.push('/* === 轴 2：质感层（paper 宣笺 / porcelain 瓷釉 / seal 墨印） === */');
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

  // 现代内核渐进增强：OKLCH 画布微染 + 瓷釉半透与随色浮影 + 墨印零染锁死
  chunks.push('/* === 现代内核 OKLCH 质感微染与瓷釉通透层（Chromium 111+ / uTools 8.0.2） === */');
  chunks.push('@supports (color: color-mix(in oklch, red, blue)) {');
  chunks.push(
    renderRule(
      ':root, [data-he-texture="paper"]',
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
      '[data-he-texture="porcelain"]',
      {
        '--he-bg': 'color-mix(in oklch, var(--he-ground-bg), var(--he-swatch) var(--he-bg-mix))',
        '--he-panel-bg': 'color-mix(in oklch, color-mix(in oklch, var(--he-panel-base-bg), var(--he-swatch) var(--he-surface-mix)) var(--he-surface-alpha), transparent)',
        '--he-header-bg': 'color-mix(in oklch, color-mix(in oklch, var(--he-header-base-bg), var(--he-swatch) var(--he-surface-mix)) 82%, transparent)',
        '--he-surface-bg': 'color-mix(in oklch, color-mix(in oklch, var(--he-surface-base-bg), var(--he-swatch) var(--he-surface-mix)) var(--he-surface-alpha), transparent)',
        '--he-shadow-sm': '0 4px 14px -2px color-mix(in srgb, var(--he-swatch) 22%, transparent), 0 2px 6px rgba(15, 23, 42, 0.05)',
        '--he-shadow-md': '0 14px 34px -8px color-mix(in srgb, var(--he-swatch) 28%, transparent), 0 4px 12px rgba(15, 23, 42, 0.06)',
        '--he-shadow-lg': '0 24px 52px -12px color-mix(in srgb, var(--he-swatch) 34%, transparent), 0 8px 20px rgba(15, 23, 42, 0.08)',
      },
      [],
      '  '
    )
  );
  chunks.push(
    renderRule(
      darkSelfAndDesc('[data-he-texture="porcelain"]'),
      {
        '--he-shadow-sm': '0 4px 16px -2px rgba(0, 0, 0, 0.44), 0 0 18px -6px color-mix(in srgb, var(--he-swatch) 24%, transparent)',
        '--he-shadow-md': '0 14px 36px -8px rgba(0, 0, 0, 0.58), 0 0 28px -8px color-mix(in srgb, var(--he-swatch) 28%, transparent)',
        '--he-shadow-lg': '0 24px 54px -12px rgba(0, 0, 0, 0.7), 0 0 40px -10px color-mix(in srgb, var(--he-swatch) 32%, transparent)',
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
    lightTokens['--he-seal-text'] = calibrateSealTextAcrossTextures(lightPalette, lightTokens, false);
    darkTokens['--he-seal-text'] = calibrateSealTextAcrossTextures(darkPalette, darkTokens, true);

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

function buildRuntimeCss() {
  const defaultLightPalette = resolvePaletteConfig('tianqing', { isDark: false });
  const defaultDarkPalette = resolvePaletteConfig('tianqing', { isDark: true });
  const pickBase = (isDark, pal) => {
    const all = {
      ...computeModeTokens(isDark),
      ...computeTextureTokens('paper', isDark, pal.tone),
      ...computePaletteTokens(pal, isDark),
    };
    return {
      '--he-font-body': all['--he-font-body'],
      '--he-font-display': all['--he-font-display'],
      '--he-font-mono': all['--he-font-mono'],
      '--he-bg': all['--he-bg'],
      '--he-panel-bg': all['--he-panel-bg'],
      '--he-header-bg': all['--he-header-bg'],
      '--he-surface-bg': all['--he-surface-bg'],
      '--he-text': all['--he-text'],
      '--he-text-secondary': all['--he-text-secondary'],
      '--he-primary': all['--he-primary'],
      '--he-on-primary': all['--he-on-primary'],
      '--he-ink': all['--he-ink'],
      '--he-border': all['--he-border'],
    };
  };

  const chunks = [
    '/**',
    ' * @heshe/theme — JS/Vue/Svelte 运行时极简样式层（~1.5 KB）',
    ' * 仅包含 @property 颜色过渡注册与最简明暗兜底色；其余三轴变量由 createThemeManager / createThemePlugin 动态注入。',
    ' */',
    '',
    '/* === @property 颜色过渡注册 === */',
  ];

  for (const [name, initial] of [
    ['--he-swatch', '#72B2BE'],
    ['--he-primary', '#2E6F7D'],
    ['--he-ink', '#235966'],
    ['--he-seal', '#8C6848'],
    ['--he-bg', '#E6EEEA'],
    ['--he-aura', 'rgba(114, 178, 190, 0.18)'],
  ]) {
    chunks.push(`@property ${name} {\n  syntax: "<color>";\n  inherits: true;\n  initial-value: ${initial};\n}`);
  }
  chunks.push('');

  const lightBase = pickBase(false, defaultLightPalette);
  const darkBase = pickBase(true, defaultDarkPalette);

  chunks.push('/* === 首屏明暗兜底（JS 启动前生效） === */');
  chunks.push(renderRule(':root, [data-he-mode="light"]', lightBase, ['color-scheme: light;']));
  chunks.push('');
  chunks.push('@media (prefers-color-scheme: dark) {');
  chunks.push(renderRule(':root:not([data-he-mode="light"])', darkBase, ['color-scheme: dark;'], '  '));
  chunks.push('}');
  chunks.push('');
  chunks.push(
    renderRule(
      ':root[data-he-mode="dark"], :root.dark, [data-he-mode="dark"], .dark',
      darkBase,
      ['color-scheme: dark;']
    )
  );
  chunks.push('');

  return chunks.join('\n');
}

fs.mkdirSync(distDir, { recursive: true });

const tokensCss = buildTokensCss();
const runtimeCss = buildRuntimeCss();
const uiCss = fs.readFileSync(uiCssPath, 'utf8');
const combinedCss = `${tokensCss}\n${uiCss}`;

fs.writeFileSync(path.join(distDir, 'tokens.css'), tokensCss, 'utf8');
fs.writeFileSync(path.join(distDir, 'runtime.css'), runtimeCss, 'utf8');
fs.writeFileSync(path.join(distDir, 'ui.css'), uiCss, 'utf8');
fs.writeFileSync(path.join(distDir, 'index.css'), combinedCss, 'utf8');
fs.rmSync(path.join(distDir, 'fonts.css'), { force: true });

console.log(
  `[he-theme] Built dist/tokens.css (${(Buffer.byteLength(tokensCss) / 1024).toFixed(1)} KB), ` +
    `dist/runtime.css (${(Buffer.byteLength(runtimeCss) / 1024).toFixed(1)} KB), ` +
    `dist/ui.css (${(Buffer.byteLength(uiCss) / 1024).toFixed(1)} KB), ` +
    `dist/index.css (${(Buffer.byteLength(combinedCss) / 1024).toFixed(1)} KB)`
);

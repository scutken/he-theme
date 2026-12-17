/**
 * 三轴 CSS Token 计算器：明暗（mode）× 质感（texture）× 色彩（palette）。
 * 严格按 docs/visual-spec.md 双轨色彩模型与质感微染配方计算：
 * - 锚点色（swatch / fill / ink / seal）来自手工 AA 校准表；
 * - 纸/釉画布与表面微染在 OKLab 空间按质感比例混入 swatch（seal 锁死 0%）。
 */

import { mixColors, mixColorsOklab, withAlpha, readableOn, compositeOver, ensureContrast } from './color.js';
import { resolveTextureConfig } from './textures.js';

export const DISPLAY_FONT_STACK =
  '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, serif';

export const NEUTRAL_TOKENS = {
  light: {
    text: '#22201C',
    textSecondary: '#686258',
    panelBg: '#FCFBF7',
    headerBg: '#FBF9F4',
    surfaceBg: '#FCFBF7',
    hoverBg: 'rgba(22, 22, 21, 0.04)',
    activeBg: 'rgba(22, 22, 21, 0.075)',
    border: 'rgba(34, 32, 28, 0.08)',
    borderStrong: 'rgba(34, 32, 28, 0.16)',
    scrollbarThumb: 'rgba(34, 32, 28, 0.15)',
    scrollbarThumbHover: 'rgba(34, 32, 28, 0.28)',
    error: '#B8382B',
    shadowSm: '0 1px 2px rgba(34, 32, 28, 0.04)',
    shadowMd: '0 4px 14px rgba(34, 32, 28, 0.08)',
    shadowLg: '0 12px 30px rgba(34, 32, 28, 0.12)',
  },
  dark: {
    text: '#EDE8DF',
    textSecondary: '#9F988D',
    panelBg: '#1F1B17',
    headerBg: '#1B1814',
    surfaceBg: '#231F1A',
    hoverBg: 'rgba(255, 255, 255, 0.055)',
    activeBg: 'rgba(255, 255, 255, 0.095)',
    border: 'rgba(237, 232, 223, 0.09)',
    borderStrong: 'rgba(237, 232, 223, 0.17)',
    scrollbarThumb: 'rgba(255, 255, 255, 0.2)',
    scrollbarThumbHover: 'rgba(255, 255, 255, 0.34)',
    error: '#F07E72',
    shadowSm: '0 1px 2px rgba(0, 0, 0, 0.28)',
    shadowMd: '0 4px 14px rgba(0, 0, 0, 0.38)',
    shadowLg: '0 12px 32px rgba(0, 0, 0, 0.5)',
  },
};

function resolveSealColor(sealHex, isDark) {
  const base = sealHex || '#C4473A';
  const raw = isDark ? mixColorsOklab(base, '#ff9f90', 0.35) : base;
  const onSeal = readableOn(raw, '#11100f', '#ffffff');
  return ensureContrast(raw, onSeal, 4.55, onSeal === '#ffffff' ? '#121110' : '#ffffff');
}

/** 轴 1：仅随明暗变化的基础交互极性 Token */
export function computeModeTokens(isDark = false, varPrefix = 'he-') {
  const n = isDark ? NEUTRAL_TOKENS.dark : NEUTRAL_TOKENS.light;
  const p = (name) => `--${varPrefix}${name}`;
  return {
    [p('font-display')]: DISPLAY_FONT_STACK,
    [p('hover-bg')]: n.hoverBg,
    [p('active-bg')]: n.activeBg,
    [p('scrollbar-thumb')]: n.scrollbarThumb,
    [p('scrollbar-thumb-hover')]: n.scrollbarThumbHover,
    [p('error')]: n.error,
  };
}

/** 轴 2：质感 × 明暗 × 色温（掌控基底、文字色温、微染比例、圆角、高光与阴影） */
export function computeTextureTokens(
  textureId = 'paper',
  isDark = false,
  tone = 'neutral',
  varPrefix = 'he-'
) {
  const tex = resolveTextureConfig(textureId);
  const modeSpec = isDark ? tex.dark : tex.light;
  const toneKey = tex.absorbsTone && modeSpec.tones[tone] ? tone : 'neutral';
  const surface = modeSpec.tones[toneKey];
  const isWarm = toneKey === 'warm';
  const text = (isWarm && modeSpec.textWarm) || modeSpec.text;
  const textSecondary = (isWarm && modeSpec.textSecondaryWarm) || modeSpec.textSecondary;
  const bgMix = isDark ? tex.bgMix.dark : tex.bgMix.light;
  const surfaceMix = isDark ? tex.surfaceMix.dark : tex.surfaceMix.light;
  const p = (name) => `--${varPrefix}${name}`;

  return {
    [p('radius-sm')]: tex.radii.sm,
    [p('radius-md')]: tex.radii.md,
    [p('radius-lg')]: tex.radii.lg,
    [p('radius-badge')]: tex.radii.badge,
    [p('border-width')]: tex.borderWidth,
    [p('ribbon-height')]: tex.ribbonHeight,
    [p('surface-highlight')]: modeSpec.highlight,
    [p('text')]: text,
    [p('text-secondary')]: textSecondary,
    [p('border')]: modeSpec.border,
    [p('border-strong')]: modeSpec.borderStrong,
    [p('shadow-sm')]: modeSpec.shadowSm,
    [p('shadow-md')]: modeSpec.shadowMd,
    [p('shadow-lg')]: modeSpec.shadowLg,
    [p('bg-mix')]: `${Number((bgMix * 100).toFixed(2))}%`,
    [p('surface-mix')]: `${Number((surfaceMix * 100).toFixed(2))}%`,
    [p('ground-bg')]: surface.groundBg,
    [p('panel-base-bg')]: surface.panelBg,
    [p('header-base-bg')]: surface.headerBg,
    [p('surface-base-bg')]: surface.surfaceBg,
    // 静态回退值（纯 CSS 中由 @supports color-mix(in oklch) 叠加微染）
    [p('bg')]: surface.groundBg,
    [p('panel-bg')]: surface.panelBg,
    [p('header-bg')]: surface.headerBg,
    [p('surface-bg')]: surface.surfaceBg,
    [p('card-tinted-bg')]:
      surfaceMix > 0 ? `var(${p('accent-board-bg')}, ${surface.surfaceBg})` : surface.surfaceBg,
  };
}

/** 轴 3：色彩 × 明暗（双轨锚点 swatch / fill / ink / seal + 预计算派生色） */
export function computePaletteTokens(palette, isDark = false, options = {}) {
  const { savedPalette = palette, varPrefix = 'he-', panelBgOverride, borderOverride } = options;
  const neutral = isDark ? NEUTRAL_TOKENS.dark : NEUTRAL_TOKENS.light;
  const panelBg = panelBgOverride || neutral.panelBg;
  const border = borderOverride || neutral.border;

  const swatch = palette.swatch || palette.fill || palette.primaryColor;
  const fill = palette.fill || palette.primaryColor;
  const ink = palette.ink || palette.accentColor || fill;
  const seal = resolveSealColor(palette.seal, isDark);
  const sealSoft = withAlpha(seal, isDark ? 0.2 : 0.12);
  const sealSoftBg = compositeOver(sealSoft, panelBg);
  const sealTextBase = ensureContrast(seal, panelBg, 4.6);
  const sealText = ensureContrast(sealTextBase, sealSoftBg, 4.6);
  const savedFill = savedPalette?.fill || savedPalette?.primaryColor || fill;
  const primaryBorder = palette.primaryBorder || fill;
  const p = (name) => `--${varPrefix}${name}`;

  return {
    [p('swatch')]: swatch,
    [p('primary')]: fill,
    [p('on-primary')]: readableOn(fill, '#1c1917', '#ffffff'),
    [p('primary-border')]: primaryBorder,
    [p('ink')]: ink,
    [p('accent')]: ink,
    [p('on-accent')]: readableOn(ink, '#1c1917', '#ffffff'),
    [p('seal')]: seal,
    [p('seal-text')]: sealText,
    [p('on-seal')]: readableOn(seal, '#11100f', '#ffffff'),
    [p('seal-soft')]: sealSoft,
    [p('aura')]: withAlpha(swatch, isDark ? 0.17 : 0.15),
    [p('saved-primary')]: savedFill,
    [p('primary-soft')]: withAlpha(swatch, isDark ? 0.2 : 0.14),
    [p('primary-soft-hover')]: withAlpha(swatch, isDark ? 0.3 : 0.23),
    [p('primary-tint')]: mixColors(swatch, panelBg, isDark ? 0.08 : 0.045),
    [p('accent-line')]: mixColors(swatch, border, isDark ? 0.26 : 0.22),
    [p('accent-soft-line')]: mixColors(swatch, border, isDark ? 0.14 : 0.12),
    [p('accent-tint')]: mixColors(swatch, panelBg, isDark ? 0.1 : 0.06),
    [p('accent-board-bg')]: mixColors(swatch, panelBg, isDark ? 0.075 : 0.03),
    [p('accent-text')]: ink,
    [p('accent-text-soft')]: mixColors(ink, neutral.textSecondary, 0.55),
  };
}

/**
 * 合并计算完整三轴 Token（运行时在 OKLab 空间直接算出实值，无延迟且 60fps 友好）。
 */
export function computeTokens(palette, options = {}) {
  const {
    isDark = false,
    texture = 'paper',
    tone = palette.tone || 'neutral',
    savedPalette = options.savedTheme || palette,
    varPrefix = 'he-',
  } = options;

  const tex = resolveTextureConfig(texture);
  const modeSpec = isDark ? tex.dark : tex.light;
  const toneKey = tex.absorbsTone && modeSpec.tones[tone] ? tone : 'neutral';
  const useDeepDark = Boolean(isDark && palette.deepDark && modeSpec.deepDark);
  const surface = useDeepDark ? modeSpec.deepDark : modeSpec.tones[toneKey];

  const swatch = palette.swatch || palette.fill || palette.primaryColor;
  const bgMix = useDeepDark ? 0 : isDark ? tex.bgMix.dark : tex.bgMix.light;
  const surfaceMix = useDeepDark ? 0 : isDark ? tex.surfaceMix.dark : tex.surfaceMix.light;

  const resolvedBg = bgMix > 0 ? mixColorsOklab(surface.groundBg, swatch, bgMix) : surface.groundBg;
  const resolvedPanel =
    surfaceMix > 0 ? mixColorsOklab(surface.panelBg, swatch, surfaceMix) : surface.panelBg;
  const resolvedSurface =
    surfaceMix > 0 ? mixColorsOklab(surface.surfaceBg, swatch, surfaceMix) : surface.surfaceBg;
  const resolvedHeader =
    surfaceMix > 0
      ? mixColorsOklab(surface.headerBg, swatch, Math.min(0.14, surfaceMix * 1.15))
      : surface.headerBg;

  const p = (name) => `--${varPrefix}${name}`;
  const modeTokens = computeModeTokens(isDark, varPrefix);
  const textureTokens = computeTextureTokens(texture, isDark, tone, varPrefix);
  const paletteTokens = computePaletteTokens(palette, isDark, {
    savedPalette,
    varPrefix,
    panelBgOverride: resolvedPanel,
    borderOverride: modeSpec.border,
  });

  const resolvedTintedBg =
    surfaceMix > 0 ? paletteTokens[p('accent-board-bg')] : resolvedSurface;

  return {
    ...modeTokens,
    ...textureTokens,
    ...paletteTokens,
    [p('ground-bg')]: surface.groundBg,
    [p('bg')]: resolvedBg,
    [p('panel-bg')]: resolvedPanel,
    [p('header-bg')]: resolvedHeader,
    [p('surface-bg')]: resolvedSurface,
    [p('card-tinted-bg')]: resolvedTintedBg,
  };
}

/**
 * 在 OKLab 感知空间中平滑插值两个已解析双轨色板（用于 24 节气 30 秒自然流转动画）。
 */
export function interpolatePalettes(paletteA, paletteB, t) {
  const k = Math.max(0, Math.min(1, t));
  const anchor = k < 0.5 ? paletteA : paletteB;
  const swatch = mixColorsOklab(paletteA.swatch, paletteB.swatch, k);
  const fill = mixColorsOklab(paletteA.fill, paletteB.fill, k);
  const ink = mixColorsOklab(paletteA.ink, paletteB.ink, k);
  const seal = mixColorsOklab(paletteA.seal, paletteB.seal, k);

  return {
    ...anchor,
    swatch,
    fill,
    ink,
    seal,
    primaryColor: fill,
    accentColor: ink,
  };
}

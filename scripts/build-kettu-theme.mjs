/**
 * 将 @heshe/theme（合社色谱）编译为 Kettu Themes v2 主题包。
 *
 * 单一数据源：直接复用 src/presets.js、src/textures.js、src/color.js、src/solar-term.js。
 * 每个传统色 / 节气色都在 OKLab 感知空间中按自身冷暖 tone（warm / cool / neutral）与本色 swatch
 * 浸染整套画布、侧栏、卡片、边框、气泡、代码区与终端底色；
 * 「材质三境」按顺序叠加：
 * - 宣笺（paper）：保留完整宣纸色染氛围 + 温润圆角 + 哑光质感
 * - 瓷釉（porcelain）：保留完整色染氛围 + 饱满大圆角 + 毛玻璃浮层
 * - 墨印（seal）：回归 0% 染色纯净中性灰阶 + 锐角实墨边框，仅留当前传统色强调点睛
 *
 * 全量（3 材质 × 19 色板 × 昼夜双模式）按 Kettu 最坏背景图叠加模型通过 WCAG AA（≥ 4.5:1）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePaletteId, resolvePaletteConfig } from '../src/presets.js';
import { TEXTURE_PRESETS } from '../src/textures.js';
import {
  mixColorsOklab,
  withAlpha,
  readableOn,
  ensureContrast,
  compositeOver,
  parseColor,
  toHex,
} from '../src/color.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const defaultOutDir = path.join(rootDir, 'dist', 'kettu', 'heshe');
const staticAssetsDir = path.join(rootDir, 'scripts', 'kettu-assets');

export const KETTU_THEME_ID = 'heshe';

/** 背景图默认浓度：兼顾宋韵青绿留白画卷与零对比度告警 */
export const DEFAULT_THREAD_BG_OPACITY = 0.14;

/** 传统八色展示顺序（以合社默认「天青」为首） */
export const CLASSIC_PALETTE_ORDER = [
  'tianqing',
  'zhusha',
  'hupo',
  'liujin',
  'zhuqing',
  'dailan',
  'zitan',
  'ink',
];

/** 精选四时节气（春夏秋冬代表色）+ 岁朝 + 两款秘色 */
export const CURATED_SOLAR_IDS = [
  'solar-jingzhe',
  'solar-qingming',
  'solar-mangzhong',
  'solar-xiazhi',
  'solar-dashu',
  'solar-qiufen',
  'solar-hanlu',
  'solar-dongzhi',
  'fest-spring',
  'easter-qianli',
  'easter-ruyao',
];

const PALETTE_EN_LABELS = {
  tianqing: 'Celadon · Tianqing',
  zhusha: 'Cinnabar · Zhusha',
  hupo: 'Amber · Hupo',
  liujin: 'Gilded · Liujin',
  zhuqing: 'Bamboo · Zhuqing',
  dailan: 'Indigo · Dailan',
  zitan: 'Rosewood · Zitan',
  ink: 'Ink Wash · Shuimo',
  'solar-lichun': 'Lichun · Primrose',
  'solar-yushui': 'Yushui · Willow',
  'solar-jingzhe': 'Jingzhe · Peach Blossom',
  'solar-chunfen': 'Chunfen · Clear Sky',
  'solar-qingming': 'Qingming · Paulownia',
  'solar-guyu': 'Guyu · Lilac',
  'solar-lixia': 'Lixia · Gardenia',
  'solar-xiaoman': 'Xiaoman · Pomegranate',
  'solar-mangzhong': 'Mangzhong · Wheat Gold',
  'solar-xiazhi': 'Xiazhi · Cerulean',
  'solar-xiaoshu': 'Xiaoshu · Lotus Mist',
  'solar-dashu': 'Dashu · Firefly Ink',
  'solar-liqiu': 'Liqiu · Autumn Bamboo',
  'solar-chushu': 'Chushu · Mountain Blue',
  'solar-bailu': 'Bailu · Autumn Gold',
  'solar-qiufen': 'Qiufen · Osmanthus Ochre',
  'solar-hanlu': 'Hanlu · Maple Crimson',
  'solar-shuangjiang': 'Shuangjiang · Persimmon',
  'solar-lidong': 'Lidong · Amber Brown',
  'solar-xiaoxue': 'Xiaoxue · Frost Cyan',
  'solar-daxue': 'Daxue · Snow Silver',
  'solar-dongzhi': 'Dongzhi · Deep Ultramarine',
  'solar-xiaohan': 'Xiaohan · Winter Pine',
  'solar-dahan': 'Dahan · Plum Purple',
  'fest-spring': 'Spring Festival · Vermilion Gold',
  'fest-lantern': 'Lantern Festival · Warm Glow',
  'fest-dragon': 'Dragon Boat · Mugwort Green',
  'fest-midautumn': 'Mid-Autumn · Osmanthus Moon',
  'easter-qianli': 'A Thousand Li · Malachite',
  'easter-ruyao': 'Ru Kiln · Sky After Rain',
};

/**
 * 计算背景图透明度为 opacity 时，Kettu 对比度检查器采用的最坏情况等效底色：
 * - 浅色模式最坏像素为纯黑 #000000 叠加 opacity
 * - 深色模式最坏像素为纯白 #FFFFFF 叠加 opacity
 */
export function worstCaseBackdrop(bgColor, isDark, opacity = DEFAULT_THREAD_BG_OPACITY) {
  const opaqueBg =
    parseColor(bgColor).a < 0.999 ? compositeOver(bgColor, isDark ? '#1A1A19' : '#FAF9F5') : bgColor;
  if (opacity <= 0) return toHex(opaqueBg);
  const worstPixel = isDark ? `rgba(255, 255, 255, ${opacity})` : `rgba(0, 0, 0, ${opacity})`;
  return compositeOver(worstPixel, opaqueBg);
}

function calibrateAgainstBackdrops(fgHex, backdrops, isDark, minRatio = 4.65) {
  const goal = isDark ? '#FFFFFF' : '#11100F';
  let current = toHex(fgHex);
  for (const bg of backdrops) {
    current = ensureContrast(current, bg, minRatio, goal);
  }
  return current;
}

/** 收集某套表面色在 Kettu 最坏背景叠加模型下的全部审计底色 */
function collectSurfaceAuditBackdrops(colors, isDark, opacity = DEFAULT_THREAD_BG_OPACITY) {
  const bgApp = colors['bg-app'];
  const bgSurface = parseColor(colors['bg-surface']).a < 0.999 ? compositeOver(colors['bg-surface'], bgApp) : colors['bg-surface'];
  const bgSidebar = parseColor(colors['bg-sidebar']).a < 0.999 ? compositeOver(colors['bg-sidebar'], bgApp) : colors['bg-sidebar'];
  const bgSubtle = parseColor(colors['bg-subtle']).a < 0.999 ? compositeOver(colors['bg-subtle'], bgApp) : colors['bg-subtle'];
  const bgCodeBlock =
    parseColor(colors['bg-code-block']).a < 0.999 ? compositeOver(colors['bg-code-block'], bgApp) : colors['bg-code-block'];

  const worstApp = worstCaseBackdrop(bgApp, isDark, opacity);
  const worstSurface = worstCaseBackdrop(bgSurface, isDark, opacity);
  const worstSidebar = worstCaseBackdrop(bgSidebar, isDark, opacity);
  const worstSubtle = worstCaseBackdrop(bgSubtle, isDark, opacity);
  const worstCodeBlock = worstCaseBackdrop(bgCodeBlock, isDark, opacity);
  const worstHover =
    parseColor(colors['bg-hover']).a < 0.999
      ? compositeOver(colors['bg-hover'], worstApp)
      : worstCaseBackdrop(colors['bg-hover'], isDark, opacity);
  const worstSelected =
    parseColor(colors['bg-selected']).a < 0.999
      ? compositeOver(colors['bg-selected'], worstApp)
      : worstCaseBackdrop(colors['bg-selected'], isDark, opacity);

  return [worstApp, worstSurface, worstSidebar, worstHover, worstSelected, worstSubtle, worstCodeBlock];
}

/** 三境材质的形状与模糊 tokens */
export const TEXTURE_PROFILES = {
  paper: {
    id: 'paper',
    label: { en: 'Xuan Paper', 'zh-CN': '宣笺' },
    swatch: { light: '#ECEAE3', dark: '#1F1F1D' },
    tokens: {
      radius: 10,
      'composer-radius': 16,
      'message-user-radius': 12,
      'code-block-radius': 10,
      'button-radius': 8,
      'sidebar-item-radius': 8,
      'blur-surface': 0,
      'blur-sidebar': 0,
      'line-height-prose': 1.66,
    },
  },
  porcelain: {
    id: 'porcelain',
    label: { en: 'Porcelain Glaze', 'zh-CN': '瓷釉' },
    swatch: { light: '#E7F0F0', dark: '#172127' },
    tokens: {
      radius: 14,
      'composer-radius': 20,
      'message-user-radius': 18,
      'code-block-radius': 14,
      'button-radius': 12,
      'sidebar-item-radius': 12,
      'blur-surface': 16,
      'blur-sidebar': 18,
      'line-height-prose': 1.66,
    },
  },
  seal: {
    id: 'seal',
    label: { en: 'Woodblock Seal', 'zh-CN': '墨印' },
    swatch: { light: '#F4F4F2', dark: '#111214' },
    tokens: {
      radius: 3,
      'composer-radius': 4,
      'message-user-radius': 3,
      'code-block-radius': 3,
      'button-radius': 2,
      'sidebar-item-radius': 2,
      'blur-surface': 0,
      'blur-sidebar': 0,
      'line-height-prose': 1.62,
    },
  },
};

/** 墨印材质专用的 0% 染色纯灰表面覆写（严格遵循 he-theme「墨印锁死纯净中性灰阶」规范） */
function buildSealNeutralSurfacePatch(isDark) {
  const spec = isDark ? TEXTURE_PRESETS.seal.dark : TEXTURE_PRESETS.seal.light;
  const tones = spec.tones.neutral;
  const raw = isDark
    ? {
        'bg-app': tones.headerBg,
        'bg-sidebar': tones.groundBg,
        'bg-surface': tones.surfaceBg,
        'bg-subtle': '#1F2227',
        'bg-raised': '#24272D',
        'bg-hover': '#22252B',
        'bg-selected': '#2B2F37',
        'bg-code-inline': 'rgba(240, 241, 243, 0.085)',
        'bg-code-block': '#121316',
        'queue-back': '#1A1C20',
        'border-default': 'rgba(240, 241, 243, 0.24)',
        'border-subtle': 'rgba(240, 241, 243, 0.13)',
        'border-strong': 'rgba(240, 241, 243, 0.44)',
        'text-primary': spec.text,
        'text-secondary': '#BDC2CC',
        'text-tertiary': '#ABB1BC',
        'text-placeholder': '#A4AAB5',
        'text-disabled': '#626873',
        'icon-default': '#B5BAC4',
        'code-inline': spec.text,
        'message-user-bg': '#22262D',
        'message-user-fg': spec.text,
        'message-user-border': 'rgba(240, 241, 243, 0.28)',
        'code-block-header-bg': '#1C1E22',
        'code-block-header-fg': '#BDC2CC',
        'code-block-border': 'rgba(240, 241, 243, 0.24)',
        'composer-bg': tones.surfaceBg,
        'composer-tray-bg': '#1F2227',
        'composer-border': 'rgba(240, 241, 243, 0.28)',
        'composer-fg': spec.text,
        'sidebar-item-fg': '#BDC2CC',
        'sidebar-item-hover-bg': '#1B1D21',
        'sidebar-item-hover-fg': spec.text,
        'sidebar-item-active-bg': '#262930',
        'sidebar-item-active-fg': spec.text,
        'sidebar-group-fg': '#ABB1BC',
        'tab-track-bg': '#1C1E22',
        'tab-active-bg': '#24272D',
        'tab-active-fg': spec.text,
        'subagent-bg': tones.surfaceBg,
        'subagent-border': 'rgba(240, 241, 243, 0.24)',
        'scrollbar-thumb': 'rgba(240, 241, 243, 0.26)',
        'scrollbar-thumb-hover': 'rgba(240, 241, 243, 0.46)',
        'scrollbar-track': 'transparent',
        track: 'rgba(240, 241, 243, 0.22)',
        'switch-thumb': '#FFFFFF',
        'terminal-background': '#121316',
        'terminal-foreground': spec.text,
      }
    : {
        'bg-app': '#FFFFFF',
        'bg-sidebar': tones.groundBg,
        'bg-surface': '#FFFFFF',
        'bg-subtle': '#F4F4F2',
        'bg-raised': '#FFFFFF',
        'bg-hover': '#EEEEEC',
        'bg-selected': '#E4E4E1',
        'bg-code-inline': 'rgba(20, 20, 19, 0.06)',
        'bg-code-block': '#F6F6F4',
        'queue-back': '#F4F4F2',
        'border-default': 'rgba(20, 20, 19, 0.24)',
        'border-subtle': 'rgba(20, 20, 19, 0.13)',
        'border-strong': 'rgba(20, 20, 19, 0.46)',
        'text-primary': spec.text,
        'text-secondary': '#454540',
        'text-tertiary': '#4E4E49',
        'text-placeholder': '#52524D',
        'text-disabled': '#94948E',
        'icon-default': '#454540',
        'code-inline': spec.text,
        'message-user-bg': '#F1F1EE',
        'message-user-fg': spec.text,
        'message-user-border': 'rgba(20, 20, 19, 0.26)',
        'code-block-header-bg': '#EFEFED',
        'code-block-header-fg': '#454540',
        'code-block-border': 'rgba(20, 20, 19, 0.24)',
        'composer-bg': '#FFFFFF',
        'composer-tray-bg': '#F4F4F2',
        'composer-border': 'rgba(20, 20, 19, 0.30)',
        'composer-fg': spec.text,
        'sidebar-item-fg': '#3F3F3B',
        'sidebar-item-hover-bg': '#EAEAE7',
        'sidebar-item-hover-fg': spec.text,
        'sidebar-item-active-bg': '#E0E0DC',
        'sidebar-item-active-fg': spec.text,
        'sidebar-group-fg': '#4E4E49',
        'tab-track-bg': '#EFEFED',
        'tab-active-bg': '#FFFFFF',
        'tab-active-fg': spec.text,
        'subagent-bg': '#FFFFFF',
        'subagent-border': 'rgba(20, 20, 19, 0.26)',
        'scrollbar-thumb': 'rgba(20, 20, 19, 0.26)',
        'scrollbar-thumb-hover': 'rgba(20, 20, 19, 0.46)',
        'scrollbar-track': 'transparent',
        track: 'rgba(20, 20, 19, 0.24)',
        'switch-thumb': '#FFFFFF',
        'terminal-background': '#F6F6F4',
        'terminal-foreground': spec.text,
      };

  const backdrops = collectSurfaceAuditBackdrops(raw, isDark);
  for (const key of [
    'text-secondary',
    'text-tertiary',
    'text-placeholder',
    'icon-default',
    'sidebar-item-fg',
    'sidebar-group-fg',
    'code-block-header-fg',
  ]) {
    raw[key] = calibrateAgainstBackdrops(raw[key], backdrops, isDark, 4.75);
  }
  return raw;
}

const SEAL_NEUTRAL_PATCH = {
  light: buildSealNeutralSurfacePatch(false),
  dark: buildSealNeutralSurfacePatch(true),
};

/**
 * 在 OKLab 空间为指定色板计算完整的「氛围浸染画布 + 强调色 + 印泥色」色板。
 * 切换不同传统色 / 节气色时，侧栏、宣纸底、卡片、气泡、边框、代码区与终端底色都会随之呈现鲜明冷暖气韵。
 */
export function buildPaletteColors(paletteId, isDark, date = new Date()) {
  const resolved = resolvePaletteConfig(paletteId, { isDark, date });
  const isInk = resolved.cssId === 'ink' || resolved.id === 'ink';
  const fill = toHex(resolved.fill);
  const swatch = toHex(resolved.swatch);
  const tone = resolved.tone || 'neutral';

  const paperMode = isDark ? TEXTURE_PRESETS.paper.dark : TEXTURE_PRESETS.paper.light;
  const useDeepDark = Boolean(isDark && resolved.deepDark && paperMode.deepDark);
  const baseTones = useDeepDark
    ? paperMode.deepDark
    : paperMode.tones[tone] || paperMode.tones.neutral;

  // 浸染比例：有彩色在 OKLab 中柔和而清晰地染透侧栏、底面与控件；水墨保持极简素雅
  // 暗色模式下将高亮本色（如鎏金/迎春黄）略压沉后再浸染，保留鲜明色相同时保证极高可读性
  const darkTintSwatch = isInk ? swatch : toHex(mixColorsOklab(swatch, '#121210', 0.28));
  const dye = (baseHex, ratio) =>
    isInk || ratio <= 0
      ? toHex(baseHex)
      : toHex(mixColorsOklab(baseHex, isDark ? darkTintSwatch : swatch, ratio));

  const bgSidebar = isInk
    ? isDark
      ? '#0A0B0D'
      : '#E7E9E6'
    : dye(baseTones.groundBg, isDark ? 0.18 : 0.15);
  const bgApp = isInk
    ? isDark
      ? '#111316'
      : '#FAFBF9'
    : dye(isDark ? baseTones.headerBg : baseTones.panelBg, isDark ? 0.12 : 0.055);
  const bgSurface = isInk
    ? isDark
      ? '#181B20'
      : '#FFFFFF'
    : dye(baseTones.surfaceBg, isDark ? 0.14 : 0.03);
  const bgSubtle = isInk
    ? isDark
      ? '#1F2329'
      : '#EFF1EE'
    : dye(isDark ? baseTones.surfaceBg : baseTones.headerBg, isDark ? 0.17 : 0.105);
  const bgRaised = isInk
    ? isDark
      ? '#232830'
      : '#FFFFFF'
    : dye(isDark ? '#2B2B29' : '#FFFFFF', isDark ? 0.15 : 0.02);
  const bgCodeBlock = isInk
    ? isDark
      ? '#0D0F12'
      : '#F2F4F1'
    : dye(isDark ? baseTones.groundBg : baseTones.panelBg, isDark ? 0.12 : 0.085);
  const codeHeaderBg = isInk
    ? isDark
      ? '#171A1F'
      : '#E9ECE8'
    : dye(isDark ? baseTones.panelBg : baseTones.headerBg, isDark ? 0.16 : 0.13);

  const bgHover = isInk
    ? isDark
      ? '#1E2228'
      : '#ECEEEB'
    : dye(bgApp, isDark ? 0.13 : 0.085);
  const bgSelected = isInk
    ? isDark
      ? '#272C34'
      : '#E1E5E1'
    : dye(bgApp, isDark ? 0.22 : 0.15);
  const sidebarHoverBg = isInk
    ? isDark
      ? '#171A1F'
      : '#DCE0DC'
    : dye(bgSidebar, isDark ? 0.13 : 0.1);
  const sidebarActiveBg = isInk
    ? isDark
      ? '#21262E'
      : '#D2D8D3'
    : dye(bgSidebar, isDark ? 0.24 : 0.18);

  const messageUserBg = isInk
    ? isDark
      ? '#20252C'
      : '#E8ECE8'
    : dye(bgApp, isDark ? 0.26 : 0.18);
  const messageUserBorder = isInk
    ? isDark
      ? 'rgba(232, 236, 239, 0.20)'
      : 'rgba(40, 52, 58, 0.20)'
    : withAlpha(swatch, isDark ? 0.36 : 0.34);

  const borderAnchor = isInk ? (isDark ? '#E8ECEF' : '#262E32') : mixColorsOklab(swatch, isDark ? '#F0ECE4' : '#26201A', 0.45);
  const borderDefault = withAlpha(borderAnchor, isDark ? 0.18 : 0.17);
  const borderSubtle = withAlpha(borderAnchor, isDark ? 0.10 : 0.10);
  const borderStrong = withAlpha(borderAnchor, isDark ? 0.32 : 0.30);

  // 冷暖中性文字：随 tone 微调，并与本色板所有浸染表面一起做最坏叠加 AA 校准
  const textPrimary = isInk
    ? isDark
      ? '#EFF2F5'
      : '#181C1F'
    : isDark
      ? tone === 'cool'
        ? '#E9F0F0'
        : '#EFE9DF'
      : tone === 'cool'
        ? '#1A2424'
        : '#241E18';
  const rawTextSecondary = isInk
    ? isDark
      ? '#BCC2CA'
      : '#485056'
    : isDark
      ? mixColorsOklab('#BEB8AE', swatch, 0.12)
      : mixColorsOklab('#524B42', swatch, 0.14);
  const rawTextTertiary = isInk
    ? isDark
      ? '#A5ACB5'
      : '#555E65'
    : isDark
      ? mixColorsOklab('#A9A399', swatch, 0.12)
      : mixColorsOklab('#5B544A', swatch, 0.14);

  const surfaceDraft = {
    'bg-app': bgApp,
    'bg-sidebar': bgSidebar,
    'bg-surface': bgSurface,
    'bg-subtle': bgSubtle,
    'bg-raised': bgRaised,
    'bg-hover': bgHover,
    'bg-selected': bgSelected,
    'bg-code-inline': withAlpha(isInk ? (isDark ? '#E8ECEF' : '#20262A') : swatch, isDark ? 0.14 : 0.10),
    'bg-code-block': bgCodeBlock,
    'queue-back': bgSubtle,
  };

  // 同时兼顾本色板（宣笺/瓷釉）与墨印纯灰底面，确保切任何材质都零告警
  const ownBackdrops = collectSurfaceAuditBackdrops(surfaceDraft, isDark);
  const sealBackdrops = collectSurfaceAuditBackdrops(SEAL_NEUTRAL_PATCH[isDark ? 'dark' : 'light'], isDark);
  const allBackdrops = [...ownBackdrops, ...sealBackdrops];

  const textSecondary = calibrateAgainstBackdrops(rawTextSecondary, ownBackdrops, isDark, 4.75);
  const textTertiary = calibrateAgainstBackdrops(rawTextTertiary, ownBackdrops, isDark, 4.7);
  const textPlaceholder = calibrateAgainstBackdrops(rawTextTertiary, ownBackdrops, isDark, 4.7);
  const iconDefault = calibrateAgainstBackdrops(rawTextSecondary, ownBackdrops, isDark, 4.75);
  const textDisabled = isDark ? '#696660' : '#9A948A';

  // 主按钮渐变与悬停态（确保前景文字对四态全部 ≥ 4.6:1）
  const primaryFg = readableOn(fill, '#1C1917', '#FFFFFF');
  const bgGoalForFg = primaryFg === '#FFFFFF' ? '#121110' : '#FFFFFF';
  const rawPrimaryTo =
    isInk && !isDark
      ? '#D7DDD9'
      : mixColorsOklab(fill, isDark ? '#0B0C0E' : '#121110', isDark ? 0.08 : 0.1);
  const primaryTo = toHex(ensureContrast(rawPrimaryTo, primaryFg, 4.6, bgGoalForFg));
  const rawPrimaryHoverFrom =
    isInk && !isDark
      ? '#DAE0DC'
      : mixColorsOklab(fill, isDark ? '#FFFFFF' : '#121110', isDark ? 0.1 : 0.12);
  const primaryHoverFrom = toHex(ensureContrast(rawPrimaryHoverFrom, primaryFg, 4.6, bgGoalForFg));
  const rawPrimaryHoverTo =
    isInk && !isDark
      ? '#CED5D1'
      : mixColorsOklab(primaryTo, isDark ? '#FFFFFF' : '#121110', isDark ? 0.08 : 0.1);
  const primaryHoverTo = toHex(ensureContrast(rawPrimaryHoverTo, primaryFg, 4.6, bgGoalForFg));

  const link = calibrateAgainstBackdrops(resolved.ink, allBackdrops, isDark, 4.75);
  const linkHover = calibrateAgainstBackdrops(
    mixColorsOklab(link, isDark ? '#FFFFFF' : '#121110', 0.16),
    allBackdrops,
    isDark,
    4.9
  );

  // 点睛印色 seal
  const rawSeal = isDark
    ? mixColorsOklab(resolved.seal || '#8C6848', '#F2F4F7', 0.36)
    : resolved.seal || '#8C6848';
  const attentionText = calibrateAgainstBackdrops(rawSeal, allBackdrops, isDark, 4.75);
  const attentionDot = toHex(rawSeal);

  const activeControl = isInk && !isDark ? '#384248' : fill;
  const focusColor = isDark ? fill : link;
  const selectionTint = withAlpha(isInk ? (isDark ? '#E8ECEF' : '#262C30') : swatch, isDark ? 0.26 : 0.2);

  return {
    ...surfaceDraft,
    'border-default': borderDefault,
    'border-subtle': borderSubtle,
    'border-strong': borderStrong,
    'text-primary': textPrimary,
    'text-secondary': textSecondary,
    'text-tertiary': textTertiary,
    'text-placeholder': textPlaceholder,
    'text-disabled': textDisabled,
    'icon-default': iconDefault,
    'code-inline': textPrimary,
    'primary-from': fill,
    'primary-to': primaryTo,
    'primary-hover-from': primaryHoverFrom,
    'primary-hover-to': primaryHoverTo,
    'primary-ring': resolved.primaryBorder || withAlpha(activeControl, isDark ? 0.38 : 0.30),
    'primary-highlight':
      isInk && !isDark
        ? 'rgba(255, 255, 255, 0.72)'
        : isDark
          ? 'rgba(255, 255, 255, 0.18)'
          : 'rgba(255, 255, 255, 0.22)',
    'primary-foreground': primaryFg,
    focus: focusColor,
    selection: selectionTint,
    'edit-ring': focusColor,
    'edit-selection': selectionTint,
    'control-on': activeControl,
    'switch-on': activeControl,
    'switch-thumb': '#FFFFFF',
    track: borderStrong,
    send: activeControl,
    'scrollbar-thumb': withAlpha(borderAnchor, isDark ? 0.26 : 0.24),
    'scrollbar-thumb-hover': withAlpha(borderAnchor, isDark ? 0.44 : 0.40),
    'scrollbar-track': 'transparent',
    link,
    'link-hover': linkHover,
    attention: attentionText,
    'attention-dot': attentionDot,
    'heat-hue': link,
    'message-user-bg': messageUserBg,
    'message-user-fg': textPrimary,
    'message-user-border': messageUserBorder,
    'code-block-header-bg': codeHeaderBg,
    'code-block-header-fg': textSecondary,
    'code-block-border': borderDefault,
    'composer-bg': bgSurface,
    'composer-tray-bg': bgSubtle,
    'composer-border': borderDefault,
    'composer-fg': textPrimary,
    'composer-send-bg': fill,
    'composer-send-fg': primaryFg,
    'sidebar-item-fg': textSecondary,
    'sidebar-item-hover-bg': sidebarHoverBg,
    'sidebar-item-hover-fg': textPrimary,
    'sidebar-item-active-bg': sidebarActiveBg,
    'sidebar-item-active-fg': textPrimary,
    'sidebar-group-fg': textTertiary,
    'tab-track-bg': codeHeaderBg,
    'tab-active-bg': bgSurface,
    'tab-active-fg': textPrimary,
    'tab-indicator': focusColor,
    'status-dot-running': focusColor,
    'status-dot-active': focusColor,
    'status-dot-waiting': attentionDot,
    'subagent-bg': bgSurface,
    'subagent-border': borderDefault,
    'terminal-background': bgCodeBlock,
    'terminal-foreground': textPrimary,
    'terminal-cursor': focusColor,
    'terminal-selection': selectionTint,
  };
}

/** 收集全部 19 套浸染画布 + 墨印纯灰的最坏底色，用于校准共享矿物语义色与语法高亮 */
function buildCalibratedSemanticColors(isDark, date = new Date()) {
  const allPaletteIds = [...CLASSIC_PALETTE_ORDER, ...CURATED_SOLAR_IDS];
  const allBackdrops = [
    ...collectSurfaceAuditBackdrops(SEAL_NEUTRAL_PATCH[isDark ? 'dark' : 'light'], isDark),
  ];
  for (const id of allPaletteIds) {
    const pal = buildPaletteColors(id, isDark, date);
    allBackdrops.push(...collectSurfaceAuditBackdrops(pal, isDark));
  }

  const raw = isDark
    ? {
        danger: '#F49990',
        'danger-tint': '#362624',
        'danger-border': '#5B3935',
        success: '#86D9AA',
        'success-tint': '#22332B',
        merged: '#CEAEE6',
        info: '#92C4F2',
        'info-tint': '#212E3B',
        'info-tint-hover': '#293948',
        warning: '#F2CE74',
        'warning-tint': '#342D1E',
        'syntax-keyword': '#D4B6EC',
        'syntax-string': '#8CD9AE',
        'syntax-number': '#F7B380',
        'syntax-function': '#9AC9F5',
        'syntax-type': '#F4D280',
        'syntax-comment': '#B4ADA1',
        'code-success': '#86D9AA',
        'code-danger': '#F49990',
        toast: '#2B2A27',
        'toast-foreground': '#F4F1EA',
        'tooltip-bg': '#2B2A27',
        'tooltip-fg': '#FAF9F5',
        'tooltip-border': 'rgba(237, 231, 220, 0.14)',
        'status-dot-done': '#86D9AA',
        'status-dot-error': '#F49990',
        'subagent-done': '#86D9AA',
        'subagent-failed': '#F49990',
        scrim: 'rgba(0, 0, 0, 0.36)',
        'viewer-scrim': 'rgba(14, 14, 13, 0.92)',
        mark: 'rgba(229, 186, 78, 0.28)',
        checker: 'rgba(244, 243, 238, 0.07)',
        'heat-0': 'rgba(244, 243, 238, 0.065)',
        'agent-opencode': '#ABA69C',
        'agent-pi': '#D4A84E',
        'agent-other': '#6E6B63',
        'context-1': '#80AADA',
        'context-2': '#76BDC4',
        'context-3': '#B896D1',
        'context-4': '#DFB95E',
        'context-5': '#78C298',
        'context-6': '#E8887C',
        'context-7': '#9E998E',
        'ansi-black': '#383631',
        'ansi-red': '#F49990',
        'ansi-green': '#86D9AA',
        'ansi-yellow': '#F2CE74',
        'ansi-blue': '#92C4F2',
        'ansi-magenta': '#CEAEE6',
        'ansi-cyan': '#86D0D6',
        'ansi-white': '#D8D3C8',
        'ansi-bright-black': '#7E7970',
        'ansi-bright-red': '#F7ABA3',
        'ansi-bright-green': '#9EE0BA',
        'ansi-bright-yellow': '#F5DA92',
        'ansi-bright-blue': '#AAD2F5',
        'ansi-bright-magenta': '#DAC2EB',
        'ansi-bright-cyan': '#9EDCE2',
        'ansi-bright-white': '#F4F1EA',
      }
    : {
        danger: '#96281E',
        'danger-tint': '#FBF3F2',
        'danger-border': '#EED3D0',
        success: '#195A3B',
        'success-tint': '#F0F7F3',
        merged: '#56366B',
        info: '#1B4A76',
        'info-tint': '#F0F5FA',
        'info-tint-hover': '#E5EEF6',
        warning: '#704604',
        'warning-tint': '#FAF5EB',
        'syntax-keyword': '#56366B',
        'syntax-string': '#195A3B',
        'syntax-number': '#7F3C0C',
        'syntax-function': '#1B4A76',
        'syntax-type': '#694404',
        'syntax-comment': '#4E473E',
        'code-success': '#195A3B',
        'code-danger': '#96281E',
        toast: '#1F1E1C',
        'toast-foreground': '#F6F4EE',
        'tooltip-bg': '#23211E',
        'tooltip-fg': '#FAF9F5',
        'tooltip-border': 'transparent',
        'status-dot-done': '#195A3B',
        'status-dot-error': '#96281E',
        'subagent-done': '#195A3B',
        'subagent-failed': '#96281E',
        scrim: 'rgba(28, 27, 24, 0.14)',
        'viewer-scrim': 'rgba(22, 21, 19, 0.90)',
        mark: 'rgba(223, 176, 58, 0.34)',
        checker: 'rgba(28, 27, 24, 0.05)',
        'heat-0': 'rgba(28, 27, 24, 0.055)',
        'agent-opencode': '#6C6860',
        'agent-pi': '#C69935',
        'agent-other': '#8C8880',
        'context-1': '#2D5E91',
        'context-2': '#2B727A',
        'context-3': '#6E4C88',
        'context-4': '#A07418',
        'context-5': '#2E7550',
        'context-6': '#AC3B2D',
        'context-7': '#7A746A',
        'ansi-black': '#231F1A',
        'ansi-red': '#96281E',
        'ansi-green': '#195A3B',
        'ansi-yellow': '#704604',
        'ansi-blue': '#1B4A76',
        'ansi-magenta': '#56366B',
        'ansi-cyan': '#185A64',
        'ansi-white': '#59534A',
        'ansi-bright-black': '#666056',
        'ansi-bright-red': '#B3362B',
        'ansi-bright-green': '#2B734F',
        'ansi-bright-yellow': '#8E5E0A',
        'ansi-bright-blue': '#2E6296',
        'ansi-bright-magenta': '#724E8A',
        'ansi-bright-cyan': '#277480',
        'ansi-bright-white': '#9C968C',
      };

  const fgKeys = [
    'danger',
    'success',
    'merged',
    'info',
    'warning',
    'syntax-keyword',
    'syntax-string',
    'syntax-number',
    'syntax-function',
    'syntax-type',
    'syntax-comment',
    'code-success',
    'code-danger',
  ];
  for (const key of fgKeys) {
    raw[key] = calibrateAgainstBackdrops(raw[key], allBackdrops, isDark, 4.75);
  }
  return raw;
}

function getPaletteLabels(paletteId) {
  const light = resolvePaletteConfig(paletteId, { isDark: false });
  const zh = light.baseName || light.name;
  const en = PALETTE_EN_LABELS[light.cssId] || PALETTE_EN_LABELS[paletteId] || zh;
  return { en, 'zh-CN': zh };
}

function getPaletteSwatch(paletteId) {
  const light = resolvePaletteConfig(paletteId, { isDark: false });
  const dark = resolvePaletteConfig(paletteId, { isDark: true });
  if (light.cssId === 'ink') {
    return { light: '#384248', dark: '#E8ECEF' };
  }
  return { light: toHex(light.fill), dark: toHex(dark.fill) };
}

/**
 * 构建完整的 Kettu Theme Format 2 JSON 对象。
 * 选项顺序：1. 经典传统八色 → 2. 四时节气与秘色 → 3. 材质三境（宣笺/瓷釉保留色染，墨印锁死纯灰）
 */
export function buildKettuTheme({ defaultSolar = null, date = new Date() } = {}) {
  const basePaletteId = defaultSolar ? normalizePaletteId(defaultSolar) : 'tianqing';
  const baseResolvedLight = resolvePaletteConfig(basePaletteId, { isDark: false, date });
  const baseIsClassic = CLASSIC_PALETTE_ORDER.includes(baseResolvedLight.cssId);

  const defaultClassic = baseIsClassic ? baseResolvedLight.cssId : 'tianqing';
  const defaultSolarChoice = baseIsClassic ? 'none' : baseResolvedLight.cssId;

  const semanticLight = buildCalibratedSemanticColors(false, date);
  const semanticDark = buildCalibratedSemanticColors(true, date);

  const baseLightColors = {
    ...semanticLight,
    ...buildPaletteColors(basePaletteId, false, date),
  };
  const baseDarkColors = {
    ...semanticDark,
    ...buildPaletteColors(basePaletteId, true, date),
  };

  // 选项 1：经典传统八色（每项完整浸染侧栏/宣纸/卡片/气泡/边框/终端）
  const classicChoices = CLASSIC_PALETTE_ORDER.map((id) => {
    const choice = {
      value: id,
      label: getPaletteLabels(id),
      swatch: getPaletteSwatch(id),
    };
    if (id !== defaultClassic || !baseIsClassic) {
      choice.patch = {
        light: { colors: buildPaletteColors(id, false, date) },
        dark: { colors: buildPaletteColors(id, true, date) },
      };
    }
    return choice;
  });

  // 选项 2：四时节气与秘色（默认沿用传统八色；选中任意节气或秘色即时整页换色）
  const solarIds = [...CURATED_SOLAR_IDS];
  if (!baseIsClassic && !solarIds.includes(baseResolvedLight.cssId)) {
    solarIds.unshift(baseResolvedLight.cssId);
  }
  const solarChoices = [
    {
      value: 'none',
      label: { en: 'Use Classic Palette', 'zh-CN': '沿用传统八色' },
      swatch: { light: '#72B2BE', dark: '#76B7C4' },
    },
    ...solarIds.map((id) => ({
      value: id,
      label: getPaletteLabels(id),
      swatch: getPaletteSwatch(id),
      patch: {
        light: { colors: buildPaletteColors(id, false, date) },
        dark: { colors: buildPaletteColors(id, true, date) },
      },
    })),
  ];

  // 选项 3：材质三境（排在色彩之后：宣笺=默认，瓷釉=大圆角+毛玻璃半透浮层并保留色染，墨印=锐角+0%染色纯灰实框）
  const textureChoices = [
    {
      value: 'paper',
      label: TEXTURE_PROFILES.paper.label,
      swatch: TEXTURE_PROFILES.paper.swatch,
    },
    {
      value: 'porcelain',
      label: TEXTURE_PROFILES.porcelain.label,
      swatch: TEXTURE_PROFILES.porcelain.swatch,
      patch: {
        tokens: { ...TEXTURE_PROFILES.porcelain.tokens },
        light: {
          colors: {
            'bg-surface': 'rgba(255, 255, 255, 0.74)',
            'bg-raised': 'rgba(255, 255, 255, 0.86)',
            'composer-bg': 'rgba(255, 255, 255, 0.76)',
            'subagent-bg': 'rgba(255, 255, 255, 0.74)',
            'tab-active-bg': 'rgba(255, 255, 255, 0.84)',
          },
        },
        dark: {
          colors: {
            'bg-surface': 'rgba(22, 26, 30, 0.72)',
            'bg-raised': 'rgba(30, 35, 41, 0.82)',
            'composer-bg': 'rgba(22, 26, 30, 0.74)',
            'subagent-bg': 'rgba(22, 26, 30, 0.72)',
            'tab-active-bg': 'rgba(32, 38, 44, 0.82)',
          },
        },
      },
    },
    {
      value: 'seal',
      label: TEXTURE_PROFILES.seal.label,
      swatch: TEXTURE_PROFILES.seal.swatch,
      patch: {
        tokens: { ...TEXTURE_PROFILES.seal.tokens },
        light: { colors: { ...SEAL_NEUTRAL_PATCH.light } },
        dark: { colors: { ...SEAL_NEUTRAL_PATCH.dark } },
      },
    },
  ];

  const solarBanner = baseResolvedLight.solarTerm
    ? `当前默认锁定时令：${baseResolvedLight.name}（${baseResolvedLight.phenology}）。`
    : '内置传统八色（含阴阳水墨）与 11 套四时节气秘色，支持宣笺 / 瓷釉 / 墨印三境材质与可调青绿山水背景，昼夜双模式均通过 WCAG AA 对比度校准。';

  return {
    kettuTheme: 2,
    name: '合社 · HeShe',
    author: 'addyu · 合社',
    version: '0.3.2',
    license: 'MIT',
    description: `宋韵中国风主题，源自 @heshe/theme。${solarBanner}`,
    preview: 'assets/preview.png',
    fonts: {
      ui: 'inter',
      prose: 'inter',
      heading: 'source-serif-4',
      code: 'jetbrains-mono',
    },
    tokens: { ...TEXTURE_PROFILES.paper.tokens },
    icons: {
      app: 'assets/icons/app-icon.png',
    },
    options: [
      {
        id: 'palette',
        type: 'choice',
        label: {
          en: 'Traditional palette',
          'zh-CN': '经典传统八色',
        },
        description: {
          en: 'Switch among eight traditional Chinese pigments with coordinated sidebar, canvas, bubble and border tones.',
          'zh-CN': '切换天青、朱砂、琥珀、鎏金、竹青、黛蓝、紫檀与阴阳水墨，整页侧栏、宣纸与气泡随色联动。',
        },
        default: defaultClassic,
        choices: classicChoices,
      },
      {
        id: 'solar-palette',
        type: 'choice',
        label: {
          en: 'Solar terms & treasures',
          'zh-CN': '四时节气与秘色',
        },
        description: {
          en: 'Override the classic palette with curated 24 solar-term pigments or hidden kiln treasures.',
          'zh-CN': '选择任一节气或千里江山 / 汝窑秘色即可整页换色；选回首项则恢复上方传统八色。',
        },
        default: defaultSolarChoice,
        choices: solarChoices,
      },
      {
        id: 'texture',
        type: 'choice',
        label: {
          en: 'Material texture',
          'zh-CN': '材质三境',
        },
        description: {
          en: 'Xuan Paper (matte), Porcelain Glaze (frosted glass + soft radii), or Woodblock Seal (pure neutral gray + crisp ink borders).',
          'zh-CN': '「宣笺」哑光温润、「瓷釉」半透毛玻璃与大圆角、「墨印」切回 0% 染色纯灰与锐角实框。',
        },
        default: 'paper',
        choices: textureChoices,
      },
      {
        id: 'generous-reading',
        type: 'toggle',
        label: {
          en: 'Relaxed prose spacing',
          'zh-CN': '舒展阅读行距',
        },
        description: {
          en: 'Increase conversation prose line height for comfortable long-form reading.',
          'zh-CN': '放宽对话正文行距至 1.78，契合宣笺长文阅读节奏。',
        },
        default: false,
        whenTrue: {
          tokens: {
            'line-height-prose': 1.78,
          },
        },
      },
      {
        id: 'thread-bg-opacity',
        type: 'range',
        label: {
          en: 'Ink-wash landscape opacity',
          'zh-CN': '青绿山水背景浓度',
        },
        description: {
          en: 'Set to 0 for a clean dyed canvas, or raise to reveal the Song-style ink-wash mountains.',
          'zh-CN': '拉到 0 为纯色染宣纸底面，适度调高展现宋韵青绿山水留白画卷。',
        },
        default: DEFAULT_THREAD_BG_OPACITY,
        min: 0,
        max: 0.65,
        step: 0.03,
        target: 'backgrounds.thread.opacity',
      },
    ],
    light: {
      code: 'vitesse-light',
      backgrounds: {
        thread: {
          src: 'assets/backgrounds/bg-light.webp',
          fit: 'cover',
          position: 'right bottom',
          opacity: DEFAULT_THREAD_BG_OPACITY,
        },
      },
      colors: baseLightColors,
    },
    dark: {
      code: 'vitesse-dark',
      backgrounds: {
        thread: {
          src: 'assets/backgrounds/bg-dark.webp',
          fit: 'cover',
          position: 'right bottom',
          opacity: DEFAULT_THREAD_BG_OPACITY,
        },
      },
      colors: baseDarkColors,
    },
  };
}

/**
 * 构建随主题色实时联动气韵的 Kettu theme.css。
 * - 使用 CSS 变量驱动工作区顶角柔光，切任意传统色 / 节气色时氛围自动流转；
 * - 不触碰 [data-kettu-region='composer'] 外层容器，避免产生直角外框。
 */
export function buildKettuCss() {
  return `/* 合社色谱 · HeShe — Kettu Themes v2 custom stylesheet */

/* 1. 随当前传统色 / 节气色联动的顶角气韵微光 */
html[data-theme='light'] [data-kettu-region='sheet'] {
  background-image:
    radial-gradient(ellipse 56% 42% at 88% 8%, color-mix(in srgb, var(--primary-from) 9%, transparent), transparent 72%),
    radial-gradient(ellipse 46% 36% at 10% 92%, color-mix(in srgb, var(--attention-dot) 6%, transparent), transparent 70%);
}

html[data-theme='dark'] [data-kettu-region='sheet'] {
  background-image:
    radial-gradient(ellipse 58% 44% at 88% 10%, color-mix(in srgb, var(--primary-from) 12%, transparent), transparent 72%),
    radial-gradient(ellipse 46% 36% at 10% 92%, color-mix(in srgb, var(--attention-dot) 8%, transparent), transparent 70%);
}

/* 2. 侧边栏当前项：左侧主色竖签 + 平滑过渡 */
[data-kettu-slot='sidebar-item'] {
  transition: background-color 160ms ease, color 160ms ease, box-shadow 180ms ease;
}

[data-kettu-slot='sidebar-item'][aria-current='page'] {
  box-shadow: inset 3px 0 0 var(--primary-from);
}

/* 3. 代码块：呼应合社色谱「顶丝」点睛，顶部 2px 主题色细眉 */
[data-kettu-slot='code-block'] {
  border-top: 2px solid color-mix(in srgb, var(--primary-from) 55%, var(--code-block-border));
}

/* 4. 子代理卡片：按运行/完成/失败呈现印泥与矿物语义左侧印条 */
[data-kettu-slot='subagent-result'] {
  transition: border-color 180ms ease, box-shadow 180ms ease;
}

[data-kettu-slot='subagent-result'][data-state='running'] {
  border-left: 2.5px solid var(--attention-dot);
}

[data-kettu-slot='subagent-result'][data-state='done'] {
  border-left: 2.5px solid var(--subagent-done);
}

[data-kettu-slot='subagent-result'][data-state='failed'] {
  border-left: 2.5px solid var(--subagent-failed);
}

/* 5. 发送按钮：克制落印按压反馈 */
[data-kettu-slot='composer-send'] {
  transition: transform 120ms ease, opacity 140ms ease;
}

[data-kettu-slot='composer-send']:active:not(:disabled) {
  transform: scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  [data-kettu-slot='sidebar-item'],
  [data-kettu-slot='subagent-result'],
  [data-kettu-slot='composer-send'] {
    transition: none;
  }
  [data-kettu-slot='composer-send']:active:not(:disabled) {
    transform: none;
  }
}
`;
}

/** 写入完整 Kettu 主题包到目标目录 */
export function writeKettuThemePackage(outDir = defaultOutDir, options = {}) {
  const themeJson = buildKettuTheme(options);
  const themeCss = buildKettuCss();

  const bgDir = path.join(outDir, 'assets', 'backgrounds');
  const iconsDir = path.join(outDir, 'assets', 'icons');
  fs.mkdirSync(bgDir, { recursive: true });
  fs.mkdirSync(iconsDir, { recursive: true });

  for (const stale of [
    'thread-light.svg',
    'thread-dark.svg',
    'sheet-light.svg',
    'sheet-dark.svg',
    'bg-light.png',
    'bg-dark.png',
    'bg-light.jpg',
    'bg-dark.jpg',
  ]) {
    const stalePath = path.join(bgDir, stale);
    if (fs.existsSync(stalePath)) fs.rmSync(stalePath);
  }

  fs.writeFileSync(
    path.join(outDir, 'theme.json'),
    `${JSON.stringify(themeJson, null, 2)}\n`,
    'utf8'
  );
  fs.writeFileSync(path.join(outDir, 'theme.css'), themeCss, 'utf8');

  const assetCopies = [
    ['preview.png', path.join(outDir, 'assets', 'preview.png')],
    ['app-icon.png', path.join(iconsDir, 'app-icon.png')],
    ['bg-light.webp', path.join(bgDir, 'bg-light.webp')],
    ['bg-dark.webp', path.join(bgDir, 'bg-dark.webp')],
  ];
  for (const [srcName, destPath] of assetCopies) {
    const srcPath = path.join(staticAssetsDir, srcName);
    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }

  return { outDir, themeJson };
}

function resolveDefaultKettuThemesDir() {
  if (process.platform === 'win32' && process.env.APPDATA) {
    return path.join(process.env.APPDATA, 'Kettu', 'themes', KETTU_THEME_ID);
  }
  if (process.platform === 'darwin' && process.env.HOME) {
    return path.join(
      process.env.HOME,
      'Library',
      'Application Support',
      'Kettu',
      'themes',
      KETTU_THEME_ID
    );
  }
  const configHome = process.env.XDG_CONFIG_HOME || path.join(process.env.HOME || '.', '.config');
  return path.join(configHome, 'Kettu', 'themes', KETTU_THEME_ID);
}

function parseCliArgs(argv) {
  const opts = { outDir: defaultOutDir, install: false, defaultSolar: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--install') {
      opts.install = true;
    } else if (arg.startsWith('--out=')) {
      opts.outDir = path.resolve(arg.slice(6));
    } else if (arg === '--out' && argv[i + 1]) {
      opts.outDir = path.resolve(argv[++i]);
    } else if (arg.startsWith('--solar=')) {
      opts.defaultSolar = arg.slice(8);
    } else if (arg === '--solar' && argv[i + 1]) {
      opts.defaultSolar = argv[++i];
    }
  }
  return opts;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const opts = parseCliArgs(process.argv.slice(2));
  const { outDir, themeJson } = writeKettuThemePackage(opts.outDir, {
    defaultSolar: opts.defaultSolar,
  });
  console.log(`Built Kettu theme "${themeJson.name}" -> ${outDir}`);

  if (opts.install) {
    const installDir = resolveDefaultKettuThemesDir();
    writeKettuThemePackage(installDir, { defaultSolar: opts.defaultSolar });
    console.log(`Installed Kettu theme -> ${installDir}`);
  }
}

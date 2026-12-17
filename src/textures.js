/**
 * 第二轴：质感（texture）定义 — 严格按 docs/visual-spec.md 第 6 节配方落位。
 * 三档正交质感：paper（笺纸）/ porcelain（瓷釉）/ seal（墨印）。
 * - 质感无 auto，由宿主应用设默认值并按需开放切换；
 * - paper / porcelain 会随色彩 tone（warm / cool / neutral）切换宣纸/釉面基底，
 *   并在 OKLab/OKLCH 空间中按比例微染本色 swatch；
 * - seal 始终 0% 染色、锁死纯净中性灰阶，可选顶部 2px 时令色丝（--he-ribbon-height）。
 */

export const TEXTURE_IDS = ['paper', 'porcelain', 'seal'];
export const TONE_IDS = ['warm', 'cool', 'neutral'];

export const TEXTURE_PRESETS = {
  paper: {
    id: 'paper',
    name: '笺纸',
    subtitle: '温润柔和 · 宣纸陪伴感',
    absorbsTone: true,
    bgMix: { light: 0.065, dark: 0.075 },
    surfaceMix: { light: 0.018, dark: 0.065 },
    radii: { sm: '6px', md: '9px', lg: '14px', badge: '999px' },
    borderWidth: '1px',
    ribbonHeight: '0px',
    light: {
      highlight: 'none',
      text: '#22201C',
      textSecondary: '#686258',
      border: 'rgba(34, 32, 28, 0.08)',
      borderStrong: 'rgba(34, 32, 28, 0.16)',
      shadowSm: '0 1px 2px rgba(34, 32, 28, 0.04)',
      shadowMd: '0 4px 14px rgba(34, 32, 28, 0.08)',
      shadowLg: '0 12px 30px rgba(34, 32, 28, 0.12)',
      tones: {
        warm: { groundBg: '#F7F3EA', panelBg: '#FCFBF7', headerBg: '#FBF9F4', surfaceBg: '#FCFBF7' },
        cool: { groundBg: '#F2F5F2', panelBg: '#FCFBF7', headerBg: '#F8FAF8', surfaceBg: '#FCFBF7' },
        neutral: { groundBg: '#F5F4F0', panelBg: '#FCFBF7', headerBg: '#FAF9F6', surfaceBg: '#FCFBF7' },
      },
    },
    dark: {
      highlight: 'none',
      text: '#EDE8DF',
      textSecondary: '#9F988D',
      border: 'rgba(237, 232, 223, 0.09)',
      borderStrong: 'rgba(237, 232, 223, 0.17)',
      shadowSm: '0 1px 2px rgba(0, 0, 0, 0.26)',
      shadowMd: '0 4px 14px rgba(0, 0, 0, 0.36)',
      shadowLg: '0 12px 30px rgba(0, 0, 0, 0.48)',
      deepDark: { groundBg: '#0C0D0F', panelBg: '#141619', headerBg: '#111316', surfaceBg: '#141619' },
      tones: {
        warm: { groundBg: '#171411', panelBg: '#1F1B17', headerBg: '#1B1814', surfaceBg: '#231F1A' },
        cool: { groundBg: '#131618', panelBg: '#1B1F22', headerBg: '#171B1E', surfaceBg: '#1F2428' },
        neutral: { groundBg: '#151515', panelBg: '#1D1D1D', headerBg: '#1A1A1A', surfaceBg: '#222222' },
      },
    },
  },
  porcelain: {
    id: 'porcelain',
    name: '瓷釉',
    subtitle: '器物层次 · 顶部釉光边缘',
    absorbsTone: true,
    bgMix: { light: 0.095, dark: 0.1 },
    surfaceMix: { light: 0.02, dark: 0.085 },
    radii: { sm: '5px', md: '7px', lg: '12px', badge: '3px' },
    borderWidth: '1px',
    ribbonHeight: '0px',
    light: {
      highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
      text: '#1A2424',
      textWarm: '#241F1C',
      textSecondary: '#586A6A',
      textSecondaryWarm: '#6B5E56',
      border: 'rgba(26, 36, 36, 0.09)',
      borderStrong: 'rgba(26, 36, 36, 0.18)',
      shadowSm: '0 2px 5px rgba(15, 23, 42, 0.05)',
      shadowMd: '0 8px 22px rgba(15, 23, 42, 0.09)',
      shadowLg: '0 18px 40px rgba(15, 23, 42, 0.14)',
      tones: {
        warm: { groundBg: '#F3EFEA', panelBg: '#FAFBFB', headerBg: '#F9F7F5', surfaceBg: '#FAFBFB' },
        cool: { groundBg: '#EDF2F1', panelBg: '#FAFBFB', headerBg: '#F5F8F8', surfaceBg: '#FAFBFB' },
        neutral: { groundBg: '#F0F2F2', panelBg: '#FAFBFB', headerBg: '#F7F8F8', surfaceBg: '#FAFBFB' },
      },
    },
    dark: {
      highlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.065)',
      text: '#E6EEEF',
      textWarm: '#EFEAE6',
      textSecondary: '#8EA2A8',
      textSecondaryWarm: '#A39891',
      border: 'rgba(230, 238, 239, 0.11)',
      borderStrong: 'rgba(230, 238, 239, 0.2)',
      shadowSm: '0 2px 6px rgba(0, 0, 0, 0.36)',
      shadowMd: '0 8px 24px rgba(0, 0, 0, 0.48)',
      shadowLg: '0 18px 42px rgba(0, 0, 0, 0.6)',
      deepDark: { groundBg: '#0C0D0F', panelBg: '#141619', headerBg: '#111316', surfaceBg: '#141619' },
      tones: {
        warm: { groundBg: '#151211', panelBg: '#1D1918', headerBg: '#191615', surfaceBg: '#221E1C' },
        cool: { groundBg: '#0F1417', panelBg: '#171E22', headerBg: '#13191D', surfaceBg: '#1B2328' },
        neutral: { groundBg: '#121416', panelBg: '#1A1D20', headerBg: '#16191C', surfaceBg: '#1F2327' },
      },
    },
  },
  seal: {
    id: 'seal',
    name: '墨印',
    subtitle: '工具极简 · 纯净灰阶点睛',
    absorbsTone: false,
    bgMix: { light: 0, dark: 0 },
    surfaceMix: { light: 0, dark: 0 },
    radii: { sm: '4px', md: '6px', lg: '10px', badge: '3px' },
    borderWidth: '1px',
    ribbonHeight: '2px',
    light: {
      highlight: 'none',
      text: '#161615',
      textSecondary: '#63635E',
      border: 'rgba(22, 22, 21, 0.1)',
      borderStrong: 'rgba(22, 22, 21, 0.18)',
      shadowSm: '0 1px 2px rgba(0, 0, 0, 0.04)',
      shadowMd: '0 2px 8px rgba(0, 0, 0, 0.07)',
      shadowLg: '0 6px 18px rgba(0, 0, 0, 0.11)',
      tones: {
        warm: { groundBg: '#F4F4F2', panelBg: '#FFFFFF', headerBg: '#FFFFFF', surfaceBg: '#FFFFFF' },
        cool: { groundBg: '#F4F4F2', panelBg: '#FFFFFF', headerBg: '#FFFFFF', surfaceBg: '#FFFFFF' },
        neutral: { groundBg: '#F4F4F2', panelBg: '#FFFFFF', headerBg: '#FFFFFF', surfaceBg: '#FFFFFF' },
      },
    },
    dark: {
      highlight: 'none',
      text: '#EFF0F2',
      textSecondary: '#8E939D',
      border: 'rgba(239, 240, 242, 0.11)',
      borderStrong: 'rgba(239, 240, 242, 0.2)',
      shadowSm: '0 1px 2px rgba(0, 0, 0, 0.3)',
      shadowMd: '0 2px 8px rgba(0, 0, 0, 0.42)',
      shadowLg: '0 6px 18px rgba(0, 0, 0, 0.54)',
      deepDark: { groundBg: '#0C0D0F', panelBg: '#141619', headerBg: '#111316', surfaceBg: '#141619' },
      tones: {
        warm: { groundBg: '#121315', panelBg: '#191B1E', headerBg: '#16181B', surfaceBg: '#191B1E' },
        cool: { groundBg: '#121315', panelBg: '#191B1E', headerBg: '#16181B', surfaceBg: '#191B1E' },
        neutral: { groundBg: '#121315', panelBg: '#191B1E', headerBg: '#16181B', surfaceBg: '#191B1E' },
      },
    },
  },
};

export const BUILTIN_TEXTURES = TEXTURE_IDS.map((id) => TEXTURE_PRESETS[id]);

export function resolveTextureConfig(textureId = 'paper') {
  return TEXTURE_PRESETS[textureId] || TEXTURE_PRESETS.paper;
}

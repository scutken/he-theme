import type { ComputedRef, ShallowRef, Plugin } from 'vue';
import type {
  ColorMode,
  DisplayPaletteItem,
  MotionLevel,
  ResolvedColorMode,
  ResolvedPalette,
  SolarPaletteItem,
  SolarSeasonGroup,
  StaticPaletteDefinition,
  TextureDefinition,
  TextureId,
  ThemeDefinition,
  ThemeManager,
  ThemeManagerOptions,
  ThemeState,
  ToneId,
} from './index.js';

export const HE_THEME_INJECTION_KEY: symbol;

export function createThemePlugin(
  managerOrOptions?: ThemeManager | ThemeManagerOptions
): Plugin & { manager: ThemeManager };

export interface UseThemeReturn {
  manager: ThemeManager;
  state: ShallowRef<ThemeState>;
  mode: ComputedRef<ColorMode>;
  resolvedMode: ComputedRef<ResolvedColorMode>;
  isDark: ComputedRef<boolean>;
  texture: ComputedRef<TextureId>;
  textures: ComputedRef<readonly TextureDefinition[]>;
  motion: ComputedRef<MotionLevel>;
  tone: ComputedRef<ToneId>;
  paletteId: ComputedRef<string>;
  previewPaletteId: ComputedRef<string | null>;
  activePalette: ComputedRef<Readonly<ResolvedPalette>>;
  savedPalette: ComputedRef<Readonly<ResolvedPalette>>;
  autoPalette: ComputedRef<Readonly<ResolvedPalette>>;
  palettes: ComputedRef<readonly DisplayPaletteItem[]>;
  solarPalettes: ComputedRef<readonly SolarPaletteItem[]>;
  solarPalettesBySeason: ComputedRef<readonly SolarSeasonGroup[]>;
  festivalPalettes: ComputedRef<readonly StaticPaletteDefinition[]>;
  easterPalettes: ComputedRef<readonly StaticPaletteDefinition[]>;
  solarTerm: ComputedRef<string>;
  tokens: ComputedRef<Readonly<Record<string, string>>>;
  setMode(mode: ColorMode, opts?: { persist?: boolean }): ThemeState;
  toggleMode(): ThemeState;
  setTexture(texture: TextureId, opts?: { persist?: boolean }): ThemeState;
  setMotion(motion: MotionLevel | boolean | 'on', opts?: { persist?: boolean }): ThemeState;
  toggleMotion(): ThemeState;
  setPalette(id: string, opts?: { persist?: boolean }): ThemeState;
  setPreview(id: string | null): ThemeState;
  clearPreview(): ThemeState;
  registerPalette(def: ThemeDefinition): ThemeState;
  unsubscribe(): void;
  // 兼容旧字段
  colorMode: ComputedRef<ColorMode>;
  themeId: ComputedRef<string>;
  previewThemeId: ComputedRef<string | null>;
  activeTheme: ComputedRef<Readonly<ResolvedPalette>>;
  savedTheme: ComputedRef<Readonly<ResolvedPalette>>;
  themes: ComputedRef<readonly DisplayPaletteItem[]>;
  setColorMode(mode: ColorMode, opts?: { persist?: boolean }): ThemeState;
  toggleColorMode(): ThemeState;
  setTheme(id: string, opts?: { persist?: boolean }): ThemeState;
  registerTheme(def: ThemeDefinition): ThemeState;
}

export function useTheme(explicitManager?: ThemeManager): UseThemeReturn;

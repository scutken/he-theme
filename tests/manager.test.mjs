import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createThemeManager,
  createMemoryStorage,
  resolvePaletteConfig,
  interpolatePalettes,
  computeTokens,
  compositeOver,
  contrastRatio,
  STATIC_PALETTES,
  SOLAR_PALETTES,
  ALL_SPECIAL_PALETTES,
} from '../src/index.js';
import { createThemeStore } from '../src/svelte.js';
import { heThemePreset, createTailwindPreset } from '../src/tailwind.js';

function createMockElement() {
  const attrs = new Map();
  const classes = new Set();
  const styles = new Map();
  return {
    attrs,
    classes,
    styles,
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    },
    style: {
      colorScheme: '',
      setProperty(k, v) {
        styles.set(k, v);
      },
      removeProperty(k) {
        styles.delete(k);
      },
    },
  };
}

test('3-axis manager handles mode, texture, dual-track palette, legacy aliases, and ink yin-yang', () => {
  const storage = createMemoryStorage();
  const target = createMockElement();

  const manager = createThemeManager({
    storage,
    target,
    defaultMode: 'light',
    defaultTexture: 'paper',
    defaultPalette: 'auto',
    getDate: () => new Date(2026, 1, 5), // 2026-02-05 立春·迎春黄
    deriveTokens({ palette, utils }) {
      return {
        '--custom-soft': utils.withAlpha(palette.swatch, 0.2),
      };
    },
    aliases: {
      '--primary-color': '--he-primary',
    },
  });

  const initial = manager.init();
  assert.equal(initial.paletteId, 'auto');
  assert.equal(initial.solarTerm, '立春');
  assert.equal(initial.activePalette.name, '立春·迎春黄');
  assert.equal(initial.activePalette.fill, '#966C0F');
  assert.equal(initial.activePalette.ink, '#7E5908');
  assert.equal(initial.activePalette.seal, '#4C8565');
  assert.equal(initial.texture, 'paper');
  assert.equal(initial.tone, 'warm');
  assert.equal(target.attrs.get('data-he-palette'), 'solar-lichun');
  assert.equal(target.styles.get('--primary-color'), '#966C0F');
  assert.equal(target.styles.get('--he-ink'), '#7E5908');
  assert.match(target.styles.get('--he-seal'), /^#[0-9a-f]{6}$/i);
  assert.match(target.styles.get('--he-seal-text'), /^#[0-9a-f]{6}$/i);

  // 切换到墨印质感：背景锁死纯净灰阶 #F4F4F2、顶部 2px 丝带、色温锁 neutral
  const sealState = manager.setTexture('seal');
  assert.equal(sealState.texture, 'seal');
  assert.equal(sealState.tone, 'neutral');
  assert.equal(target.styles.get('--he-bg'), '#F4F4F2');
  assert.equal(target.styles.get('--he-ribbon-height'), '2px');
  assert.equal(target.styles.get('--he-radius-badge'), '3px');

  // 旧 ID 映射兼容：red -> zhusha, default -> tianqing, gold -> liujin, cyan -> dailan
  manager.setPalette('red');
  assert.equal(manager.getState().paletteId, 'zhusha');
  assert.equal(manager.getState().activePalette.name, '朱砂');

  manager.setPalette('default');
  assert.equal(manager.getState().paletteId, 'tianqing');

  // 阴阳一体「水墨」：亮色月白带细瓷边、暗色玄墨压深至 #0C0D0F
  manager.setTexture('paper');
  manager.setPalette('ink');
  assert.equal(manager.getState().activePalette.name, '水墨·月白');
  assert.equal(target.styles.get('--he-primary'), '#E4E8E5');
  assert.equal(target.styles.get('--he-on-primary'), '#1c1917');
  assert.equal(target.styles.get('--he-primary-border'), 'rgba(40, 52, 58, 0.22)');

  manager.setMode('dark');
  assert.equal(manager.getState().activePalette.name, '水墨·玄墨');
  assert.equal(target.attrs.get('data-he-deep-dark'), 'true');
  assert.equal(target.styles.get('--he-bg'), '#0C0D0F');
  assert.equal(target.styles.get('--he-panel-bg'), '#141619');

  // 悬停预览不改动 saved-primary
  manager.setPreview('zhusha');
  assert.equal(target.styles.get('--he-primary'), '#E06E63');
  assert.equal(target.styles.get('--he-saved-primary'), '#E8ECEF');
  manager.clearPreview();
  assert.equal(manager.getState().activePalette.id, 'ink');

  manager.destroy();
});

test('all 38 palettes pass WCAG AA (>= 4.5:1) for fill, ink, seal-text, and seal chop in light & dark', () => {
  const allIds = [
    ...STATIC_PALETTES.map((p) => p.id),
    ...SOLAR_PALETTES.map((p) => p.id),
    ...ALL_SPECIAL_PALETTES.map((p) => p.id),
  ];

  assert.equal(STATIC_PALETTES.length, 8);
  assert.equal(SOLAR_PALETTES.length, 24);
  assert.equal(allIds.length, 38);

  const failures = [];
  for (const id of allIds) {
    for (const isDark of [false, true]) {
      const pal = resolvePaletteConfig(id, { isDark });
      const tokens = computeTokens(pal, { isDark, texture: 'paper' });
      const fillContrast = contrastRatio(tokens['--he-primary'], tokens['--he-on-primary']);
      const inkContrast = contrastRatio(tokens['--he-ink'], tokens['--he-surface-bg']);
      const sealOnPanel = contrastRatio(tokens['--he-seal-text'], tokens['--he-panel-bg']);
      const sealSoftBg = compositeOver(tokens['--he-seal-soft'], tokens['--he-panel-bg']);
      const sealOnSoft = contrastRatio(tokens['--he-seal-text'], sealSoftBg);
      const chopContrast = contrastRatio(tokens['--he-seal'], tokens['--he-on-seal']);
      const label = `${id} (${isDark ? 'dark' : 'light'})`;
      if (fillContrast < 4.5) failures.push(`${label} fill ${fillContrast.toFixed(2)}`);
      if (inkContrast < 4.5) failures.push(`${label} ink ${inkContrast.toFixed(2)}`);
      if (sealOnPanel < 4.5) failures.push(`${label} seal-text/panel ${sealOnPanel.toFixed(2)}`);
      if (sealOnSoft < 4.5) failures.push(`${label} seal-text/soft ${sealOnSoft.toFixed(2)}`);
      if (chopContrast < 4.5) failures.push(`${label} seal/on-seal ${chopContrast.toFixed(2)}`);
    }
  }

  assert.deepEqual(failures, [], `Contrast failures:\n${failures.join('\n')}`);
});

test('supports locking any of the 24 solar terms, festivals, and easter palettes', () => {
  const storage = createMemoryStorage();
  const target = createMockElement();
  const manager = createThemeManager({
    storage,
    target,
    defaultMode: 'light',
    defaultTexture: 'paper',
    allowedTextures: ['paper'],
  });
  manager.init();

  manager.setTexture('seal');
  assert.equal(manager.getState().texture, 'paper');

  manager.setPalette('清明');
  assert.equal(manager.getState().paletteId, 'solar-qingming');
  assert.equal(manager.getState().activePalette.name, '清明·桐叶绿');
  assert.equal(manager.getState().activePalette.phenology, '桐始华');

  manager.setPalette('fest-spring');
  assert.equal(manager.getState().activePalette.name, '岁朝·朱金');

  manager.setPalette('easter-qianli');
  assert.equal(manager.getState().activePalette.name, '千里江山·青绿');

  const a = resolvePaletteConfig(SOLAR_PALETTES[0].id, { isDark: false });
  const b = resolvePaletteConfig(SOLAR_PALETTES[1].id, { isDark: false });
  const mid = interpolatePalettes(a, b, 0.5);
  manager.setTransientPalette(mid);
  assert.equal(manager.getState().isTransient, true);
  assert.equal(manager.getState().paletteId, 'easter-qianli');
  manager.clearTransientPalette();
  assert.equal(manager.getState().isTransient, false);
});

test('createThemeStore implements Svelte readable store contract with 3 axes', () => {
  const manager = createThemeManager({
    storage: createMemoryStorage(),
    target: createMockElement(),
    defaultPalette: 'tianqing',
    defaultMode: 'light',
    defaultTexture: 'paper',
  });
  manager.init();

  const store = createThemeStore(manager);
  const snapshots = [];
  const unsub = store.subscribe((state) => snapshots.push(`${state.texture}:${state.paletteId}`));

  assert.deepEqual(snapshots, ['paper:tianqing']);
  store.setTexture('seal');
  store.setPalette('solar-shuangjiang');
  assert.deepEqual(snapshots, ['paper:tianqing', 'seal:tianqing', 'seal:solar-shuangjiang']);

  unsub();
  store.setPalette('dailan');
  assert.equal(snapshots.length, 3);
});

test('tailwind preset maps dual-track colors, seal, radii, and shadows', () => {
  assert.equal(heThemePreset.darkMode, 'class');
  assert.equal(heThemePreset.theme.extend.colors.he.primary, 'var(--he-primary)');
  assert.equal(heThemePreset.theme.extend.colors.he.ink, 'var(--he-ink)');
  assert.equal(heThemePreset.theme.extend.colors.he.seal, 'var(--he-seal)');
  assert.equal(heThemePreset.theme.extend.borderRadius['he-badge'], 'var(--he-radius-badge)');
  const custom = createTailwindPreset({ prefix: 'brand', varPrefix: 'app-' });
  assert.equal(custom.theme.extend.colors.brand.panel, 'var(--app-panel-bg)');
});

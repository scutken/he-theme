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
import { CURATED_ATMOSPHERE_MAP, resolveAtmosphereScene } from '../src/atmosphere.js';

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
  assert.equal(initial.activePalette.seal, '#3E7A5B');
  assert.equal(initial.texture, 'paper');
  assert.equal(initial.textureConfig.name, '宣笺');
  assert.equal(initial.tone, 'warm');
  assert.equal(target.attrs.get('data-he-palette'), 'solar-lichun');
  assert.equal(target.styles.get('--primary-color'), '#966C0F');
  assert.equal(target.styles.get('--he-ink'), '#7E5908');
  assert.match(target.styles.get('--he-seal'), /^#[0-9a-f]{6}$/i);
  assert.match(target.styles.get('--he-seal-text'), /^#[0-9a-f]{6}$/i);
  assert.match(target.styles.get('--he-font-body'), /PingFang SC/);
  assert.match(target.styles.get('--he-font-display'), /Kaiti SC/);
  assert.match(target.styles.get('--he-font-mono'), /ui-monospace/);

  // 切换到瓷釉质感：半透釉面 + 毛玻璃模糊 + 大圆角
  const porcelainState = manager.setTexture('porcelain');
  assert.equal(porcelainState.texture, 'porcelain');
  assert.match(target.styles.get('--he-backdrop'), /blur\(14px\)/);
  assert.equal(target.styles.get('--he-radius-lg'), '24px');

  // 切换到墨印质感：背景锁死纯净灰阶 #F4F4F2、顶部 3px 丝带、锐角 2px、色温锁 neutral
  const sealState = manager.setTexture('seal');
  assert.equal(sealState.texture, 'seal');
  assert.equal(sealState.tone, 'neutral');
  assert.equal(target.styles.get('--he-bg'), '#F4F4F2');
  assert.equal(target.styles.get('--he-ribbon-height'), '3px');
  assert.equal(target.styles.get('--he-radius-badge'), '2px');
  assert.equal(target.styles.get('--he-backdrop'), 'none');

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

  // 二态天象动效开关：toggleMotion 在 off 与 ambient 之间切换并写入 data-he-motion
  assert.equal(manager.getState().motion, 'subtle');
  const offState = manager.toggleMotion();
  assert.equal(offState.motion, 'off');
  assert.equal(target.attrs.get('data-he-motion'), 'off');
  const onState = manager.toggleMotion();
  assert.equal(onState.motion, 'ambient');
  assert.equal(target.attrs.get('data-he-motion'), 'ambient');

  manager.destroy();
});

test('all 38 palettes × 3 textures pass WCAG AA (>= 4.5:1) in light & dark', () => {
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
      for (const texture of ['paper', 'porcelain', 'seal']) {
        const pal = resolvePaletteConfig(id, { isDark });
        const tokens = computeTokens(pal, { isDark, texture });
        const effectivePanel = compositeOver(tokens['--he-panel-bg'], tokens['--he-bg']);
        const effectiveSurface = compositeOver(tokens['--he-surface-bg'], tokens['--he-bg']);
        const fillContrast = contrastRatio(tokens['--he-primary'], tokens['--he-on-primary']);
        const inkContrast = contrastRatio(tokens['--he-ink'], effectiveSurface);
        const sealOnPanel = contrastRatio(tokens['--he-seal-text'], effectivePanel);
        const sealSoftBg = compositeOver(tokens['--he-seal-soft'], effectivePanel);
        const sealOnSoft = contrastRatio(tokens['--he-seal-text'], sealSoftBg);
        const chopContrast = contrastRatio(tokens['--he-seal'], tokens['--he-on-seal']);
        const label = `${id} (${isDark ? 'dark' : 'light'}/${texture})`;
        if (fillContrast < 4.5) failures.push(`${label} fill ${fillContrast.toFixed(2)}`);
        if (inkContrast < 4.5) failures.push(`${label} ink ${inkContrast.toFixed(2)}`);
        if (sealOnPanel < 4.5) failures.push(`${label} seal-text/panel ${sealOnPanel.toFixed(2)}`);
        if (sealOnSoft < 4.5) failures.push(`${label} seal-text/soft ${sealOnSoft.toFixed(2)}`);
        if (chopContrast < 4.5) failures.push(`${label} seal/on-seal ${chopContrast.toFixed(2)}`);
      }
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

test('atmosphere engine activates only on curated 5 solar terms, 4 festivals, and 2 easter palettes', () => {
  assert.equal(Object.keys(CURATED_ATMOSPHERE_MAP).length, 11);
  assert.equal(resolveAtmosphereScene('solar-qingming'), 'qingming');
  assert.equal(resolveAtmosphereScene('solar-daxue'), 'daxue');
  assert.equal(resolveAtmosphereScene('fest-midautumn'), 'midautumn');
  assert.equal(resolveAtmosphereScene('easter-ruyao'), 'ruyao');
  // 其余节气与静态传统色保持静谧留白
  assert.equal(resolveAtmosphereScene('solar-lichun'), null);
  assert.equal(resolveAtmosphereScene('solar-xiaoman'), null);
  assert.equal(resolveAtmosphereScene('tianqing'), null);
  assert.equal(resolveAtmosphereScene('ink'), null);
});

test('bootSnapshotKey writes compact snapshot on real changes and skips preview/transient states', () => {
  const saved = new Map();
  const prevLocalStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (saved.has(k) ? saved.get(k) : null),
    setItem: (k, v) => saved.set(k, String(v)),
    removeItem: (k) => saved.delete(k),
  };

  try {
    const manager = createThemeManager({
      storage: createMemoryStorage(),
      target: createMockElement(),
      defaultMode: 'dark',
      defaultTexture: 'paper',
      defaultPalette: 'ink',
      bootSnapshotKey: 'test-boot-snap',
    });
    manager.init();

    const snap = JSON.parse(saved.get('test-boot-snap'));
    assert.equal(snap.m, 'dark');
    assert.equal(snap.t, 'paper');
    assert.equal(snap.p, 'ink');
    assert.equal(snap.d, true);
    assert.equal(snap.v['--he-bg'], '#0C0D0F');

    // 悬停预览不应覆盖持久化的首屏快照
    manager.setPreview('zhusha');
    const afterPreview = JSON.parse(saved.get('test-boot-snap'));
    assert.equal(afterPreview.p, 'ink');
    assert.equal(afterPreview.v['--he-bg'], '#0C0D0F');
    manager.destroy();
  } finally {
    if (prevLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLocalStorage;
  }
});

test('auto mode natively switches traditional festivals, supports custom resolveAutoPalette, and exposes utils', () => {
  let receivedMotion = null;
  let hasContrastUtils = false;
  let currentDate = new Date('2026-02-16T12:00:00+08:00'); // 2026 除夕

  const manager = createThemeManager({
    storage: createMemoryStorage(),
    target: createMockElement(),
    defaultMode: 'light',
    defaultTexture: 'paper',
    defaultPalette: 'auto',
    defaultMotion: 'subtle',
    getDate: () => currentDate,
    deriveTokens({ motion, utils }) {
      receivedMotion = motion;
      hasContrastUtils =
        typeof utils.contrastRatio === 'function' &&
        typeof utils.compositeOver === 'function' &&
        typeof utils.ensureContrast === 'function';
      return {};
    },
  });

  const eveState = manager.init();
  assert.equal(eveState.activePalette.id, 'auto');
  assert.equal(eveState.activePalette.cssId, 'fest-spring');
  assert.equal(eveState.activePalette.name, '岁朝·朱金');
  assert.equal(eveState.autoPalette.cssId, 'fest-spring');
  assert.equal(resolveAtmosphereScene(eveState.activePalette), 'spring');
  assert.equal(eveState.palettes[0].displayName, '岁朝·朱金');
  assert.equal(eveState.palettes[0].phenology, '爆竹迎岁朝');
  assert.equal(eveState.palettes[0].isFestival, true);
  assert.equal(receivedMotion, 'subtle');
  assert.equal(hasContrastUtils, true);

  currentDate = new Date('2026-02-24T12:00:00+08:00'); // 正月初八 -> 雨水
  const afterSpring = manager.refresh();
  assert.equal(afterSpring.activePalette.cssId, 'solar-yushui');
  assert.equal(afterSpring.activePalette.name, '雨水·嫩柳绿');

  // Opt-out via autoIncludeFestivals: false
  const noFestMgr = createThemeManager({
    storage: createMemoryStorage(),
    target: createMockElement(),
    defaultMode: 'light',
    defaultPalette: 'auto',
    autoIncludeFestivals: false,
    getDate: () => new Date('2026-02-16T12:00:00+08:00'),
  });
  assert.equal(noFestMgr.init().activePalette.cssId, 'solar-lichun');

  // Custom resolveAutoPalette hook
  const customMgr = createThemeManager({
    storage: createMemoryStorage(),
    target: createMockElement(),
    defaultMode: 'light',
    defaultPalette: 'auto',
    resolveAutoPalette: () => 'easter-ruyao',
  });
  const customState = customMgr.init();
  assert.equal(customState.activePalette.cssId, 'easter-ruyao');
  assert.equal(customState.activePalette.isDynamic, true);

  // Svelte store exposes setMotion & toggleMotion
  const store = createThemeStore(manager);
  assert.equal(store.setMotion('off').motion, 'off');
  assert.equal(store.toggleMotion().motion, 'ambient');

  manager.destroy();
  noFestMgr.destroy();
  customMgr.destroy();
});

test('manager refreshes on day rollover (visibilitychange) and syncs across tabs (storage event)', () => {
  const docListeners = new Map();
  const winListeners = new Map();
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;

  globalThis.document = {
    visibilityState: 'visible',
    documentElement: createMockElement(),
    addEventListener: (k, fn) => docListeners.set(k, fn),
    removeEventListener: (k, fn) => { if (docListeners.get(k) === fn) docListeners.delete(k); },
  };
  globalThis.window = {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener: (k, fn) => winListeners.set(k, fn),
    removeEventListener: (k, fn) => { if (winListeners.get(k) === fn) winListeners.delete(k); },
  };

  try {
    let now = new Date('2026-02-15T12:00:00+08:00');
    const manager = createThemeManager({
      storage: createMemoryStorage(),
      target: globalThis.document.documentElement,
      defaultMode: 'light',
      defaultPalette: 'auto',
      getDate: () => now,
    });
    assert.equal(manager.init().activePalette.cssId, 'solar-lichun');

    // Cross midnight into 除夕
    now = new Date('2026-02-16T08:00:00+08:00');
    docListeners.get('visibilitychange')?.();
    assert.equal(manager.getState().activePalette.cssId, 'fest-spring');

    // Cross-tab storage event updates palette & motion without throwing
    winListeners.get('storage')?.({ key: 'he-palette', newValue: 'zhusha' });
    assert.equal(manager.getState().paletteId, 'zhusha');
    winListeners.get('storage')?.({ key: 'he-motion', newValue: 'off' });
    assert.equal(manager.getState().motion, 'off');

    manager.destroy();
    assert.equal(docListeners.has('visibilitychange'), false);
    assert.equal(winListeners.has('storage'), false);
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
});

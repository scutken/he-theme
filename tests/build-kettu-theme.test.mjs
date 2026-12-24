import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildKettuTheme,
  buildKettuCss,
  writeKettuThemePackage,
  worstCaseBackdrop,
  DEFAULT_THREAD_BG_OPACITY,
  CLASSIC_PALETTE_ORDER,
  CURATED_SOLAR_IDS,
  TEXTURE_PROFILES,
} from '../scripts/build-kettu-theme.mjs';
import { compositeOver, contrastRatio, parseColor } from '../src/color.js';

function resolveOpaque(color, backdrop) {
  const parsed = parseColor(color);
  return parsed.a < 0.999 ? compositeOver(color, backdrop) : color;
}

/** 按 theme.options 声明顺序依次应用 choice patches，与 Kettu 运行时行为完全一致 */
function applyChoicePatches(theme, mode, textureVal, paletteVal, solarVal) {
  const colors = { ...theme[mode].colors };
  const tokens = { ...theme.tokens };
  const selectedByOpt = {
    palette: paletteVal,
    'solar-palette': solarVal,
    texture: textureVal,
  };

  for (const opt of theme.options) {
    if (opt.type !== 'choice') continue;
    const selectedVal = selectedByOpt[opt.id] ?? opt.default;
    const choice = opt.choices?.find((c) => c.value === selectedVal);
    if (!choice?.patch) continue;
    if (choice.patch.tokens) Object.assign(tokens, choice.patch.tokens);
    if (choice.patch[mode]?.colors) Object.assign(colors, choice.patch[mode].colors);
  }
  return { colors, tokens };
}

test('Kettu Theme v2 schema, option order, and distinct palette atmosphere tinting work properly', () => {
  const theme = buildKettuTheme();

  assert.equal(theme.kettuTheme, 2);
  assert.equal(theme.version, '0.3.2');
  assert.equal(theme.name, '合社 · HeShe');
  assert.equal(theme.author, 'addyu · 合社');
  assert.ok(theme.options.length >= 4 && theme.options.length <= 8);
  assert.equal(theme.light.backgrounds.sidebar, undefined);
  assert.equal(theme.dark.backgrounds.sidebar, undefined);

  const css = buildKettuCss();
  assert.equal(
    css.includes("[data-kettu-region='composer']"),
    false,
    'theme.css must not draw an outer rectangular border/halo on [data-kettu-region="composer"]'
  );

  // 选项顺序：色彩在前、材质在后，确保「墨印」能锁回纯灰而「瓷釉」保留色染
  const choiceOptionIds = theme.options.filter((o) => o.type === 'choice').map((o) => o.id);
  assert.deepEqual(choiceOptionIds, ['palette', 'solar-palette', 'texture']);

  // 验证不同传统色确实改变了整页氛围（侧栏、画布、气泡、主色各不相同）
  const tianqing = applyChoicePatches(theme, 'light', 'paper', 'tianqing', 'none');
  const zhusha = applyChoicePatches(theme, 'light', 'paper', 'zhusha', 'none');
  const liujin = applyChoicePatches(theme, 'light', 'paper', 'liujin', 'none');
  assert.notEqual(tianqing.colors['bg-sidebar'], zhusha.colors['bg-sidebar']);
  assert.notEqual(tianqing.colors['bg-app'], zhusha.colors['bg-app']);
  assert.notEqual(zhusha.colors['bg-sidebar'], liujin.colors['bg-sidebar']);
  assert.notEqual(tianqing.colors['message-user-bg'], zhusha.colors['message-user-bg']);

  // 验证瓷釉保留当前色染并启用大圆角 + 半透毛玻璃浮层
  const zhushaPorcelain = applyChoicePatches(theme, 'light', 'porcelain', 'zhusha', 'none');
  assert.equal(zhushaPorcelain.colors['bg-sidebar'], zhusha.colors['bg-sidebar']);
  assert.equal(zhushaPorcelain.colors['primary-from'], zhusha.colors['primary-from']);
  assert.ok(zhushaPorcelain.colors['composer-bg'].startsWith('rgba('));
  assert.ok(zhushaPorcelain.tokens['blur-surface'] >= 14);
  assert.ok(zhushaPorcelain.tokens.radius > tianqing.tokens.radius);

  // 验证墨印切回 0% 染色纯灰底面，同时保留当前传统色主按钮
  const zhushaSeal = applyChoicePatches(theme, 'light', 'seal', 'zhusha', 'none');
  const tianqingSeal = applyChoicePatches(theme, 'light', 'seal', 'tianqing', 'none');
  assert.equal(zhushaSeal.colors['bg-sidebar'], tianqingSeal.colors['bg-sidebar']);
  assert.equal(zhushaSeal.colors['bg-app'], '#FFFFFF');
  assert.equal(zhushaSeal.colors['primary-from'], zhusha.colors['primary-from']);
  assert.equal(zhushaSeal.tokens.radius, 3);
});

test('All 3 textures × 19 palettes × light/dark pass Kettu worst-case background contrast audit (>= 4.5:1)', () => {
  const theme = buildKettuTheme();
  const textureIds = Object.keys(TEXTURE_PROFILES);
  const modes = ['light', 'dark'];

  const combinations = [
    ...CLASSIC_PALETTE_ORDER.map((p) => ({ label: p, paletteVal: p, solarVal: 'none' })),
    ...CURATED_SOLAR_IDS.map((s) => ({ label: s, paletteVal: 'tianqing', solarVal: s })),
  ];

  const auditFgKeys = [
    'text-primary',
    'text-secondary',
    'text-tertiary',
    'text-placeholder',
    'icon-default',
    'link',
    'link-hover',
    'attention',
    'danger',
    'success',
    'merged',
    'info',
    'warning',
    'code-success',
    'code-danger',
    'syntax-keyword',
    'syntax-string',
    'syntax-number',
    'syntax-function',
    'syntax-type',
    'syntax-comment',
  ];

  for (const mode of modes) {
    const isDark = mode === 'dark';
    for (const texId of textureIds) {
      for (const { label, paletteVal, solarVal } of combinations) {
        const { colors } = applyChoicePatches(theme, mode, texId, paletteVal, solarVal);
        const tag = `[${mode}/${texId}/${label}]`;

        const worstApp = worstCaseBackdrop(colors['bg-app'], isDark, DEFAULT_THREAD_BG_OPACITY);
        const worstSurface = worstCaseBackdrop(
          resolveOpaque(colors['bg-surface'], colors['bg-app']),
          isDark,
          DEFAULT_THREAD_BG_OPACITY
        );
        const worstHover = worstCaseBackdrop(
          resolveOpaque(colors['bg-hover'], colors['bg-app']),
          isDark,
          DEFAULT_THREAD_BG_OPACITY
        );
        const worstSelected = worstCaseBackdrop(
          resolveOpaque(colors['bg-selected'], colors['bg-app']),
          isDark,
          DEFAULT_THREAD_BG_OPACITY
        );
        const bgSidebar = worstCaseBackdrop(
          resolveOpaque(colors['bg-sidebar'], colors['bg-app']),
          isDark,
          DEFAULT_THREAD_BG_OPACITY
        );
        const bubbleBg = worstCaseBackdrop(
          resolveOpaque(colors['message-user-bg'], colors['bg-app']),
          isDark,
          DEFAULT_THREAD_BG_OPACITY
        );

        for (const fgKey of auditFgKeys) {
          for (const [bgName, bgVal] of [
            ['bg-app(worst)', worstApp],
            ['bg-surface(worst)', worstSurface],
            ['bg-hover(worst)', worstHover],
          ]) {
            const ratio = contrastRatio(colors[fgKey], bgVal);
            assert.ok(
              ratio >= 4.5,
              `${tag} ${fgKey} (${colors[fgKey]}) on ${bgName} (${bgVal}) = ${ratio.toFixed(2)}:1 < 4.5`
            );
          }
        }

        assert.ok(contrastRatio(colors['text-primary'], bgSidebar) >= 6.0, `${tag} text-primary on sidebar`);
        assert.ok(contrastRatio(colors['text-primary'], worstSelected) >= 5.5, `${tag} text-primary on selected`);
        assert.ok(contrastRatio(colors['message-user-fg'], bubbleBg) >= 5.5, `${tag} message-user-fg on bubble`);
        assert.ok(contrastRatio(colors['sidebar-item-fg'], bgSidebar) >= 4.5, `${tag} sidebar-item-fg on sidebar`);
        assert.ok(contrastRatio(colors['sidebar-group-fg'], bgSidebar) >= 4.5, `${tag} sidebar-group-fg on sidebar`);

        for (const bgKey of ['primary-from', 'primary-to', 'primary-hover-from', 'primary-hover-to']) {
          const ratio = contrastRatio(colors['primary-foreground'], colors[bgKey]);
          assert.ok(ratio >= 4.5, `${tag} primary-foreground on ${bgKey} = ${ratio.toFixed(2)}:1 < 4.5`);
        }
        assert.ok(
          contrastRatio(colors['composer-send-fg'], colors['composer-send-bg']) >= 4.5,
          `${tag} composer-send contrast`
        );
        assert.ok(
          contrastRatio(colors['terminal-foreground'], colors['terminal-background']) >= 7.0,
          `${tag} terminal contrast`
        );
      }
    }
  }
});

test('writeKettuThemePackage emits valid files and all referenced assets exist', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'heshe-kettu-'));
  try {
    const { themeJson } = writeKettuThemePackage(tmpDir);

    const jsonText = fs.readFileSync(path.join(tmpDir, 'theme.json'), 'utf8');
    const parsed = JSON.parse(jsonText);
    assert.equal(parsed.kettuTheme, 2);

    const cssText = fs.readFileSync(path.join(tmpDir, 'theme.css'), 'utf8');
    assert.ok(cssText.length > 100 && Buffer.byteLength(cssText, 'utf8') < 512 * 1024);

    const assetPaths = [
      themeJson.preview,
      themeJson.icons.app,
      themeJson.light.backgrounds.thread.src,
      themeJson.dark.backgrounds.thread.src,
    ];
    for (const rel of assetPaths) {
      assert.ok(fs.existsSync(path.join(tmpDir, rel)), `Missing referenced asset: ${rel}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildKettuTheme supports --solar=auto and explicit solar terms', () => {
  const qingmingTheme = buildKettuTheme({ defaultSolar: '清明' });
  const solarOpt = qingmingTheme.options.find((o) => o.id === 'solar-palette');
  assert.equal(solarOpt.default, 'solar-qingming');
  assert.ok(qingmingTheme.description.includes('清明·桐叶绿'));

  const autoTheme = buildKettuTheme({
    defaultSolar: 'auto',
    date: new Date(2026, 11, 23),
  });
  const autoSolarOpt = autoTheme.options.find((o) => o.id === 'solar-palette');
  assert.equal(autoSolarOpt.default, 'solar-dongzhi');
  assert.ok(autoTheme.description.includes('冬至·墨群青'));
});

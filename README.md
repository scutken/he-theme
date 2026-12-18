# @heshe/theme

从 `he-calendar` 抽离的合社主题系统，采用 **「明暗 (`mode`) × 质感 (`texture`) × 色彩 (`palette`)」三轴正交架构**，CSS 优先、零运行时依赖、构建期预编译派生色（零 `color-mix()`，兼容 uTools WebView），支持 **原生 HTML/JS、Vue 3、Svelte（含 Tailwind）**。

## 三轴设计

1. **明暗 `mode`**：`'light' | 'dark' | 'auto'`（跟随系统深浅色），自动同步 `data-he-mode`、`.dark` 类与 `color-scheme`。
2. **质感 `texture`**：`'paper'`（宣笺：哑光宣纸与纸托笺层次）/ `'porcelain'`（瓷釉：半透毛玻璃、顶边亮釉与随色柔影）/ `'seal'`（墨印：零染色纯灰、2px 实墨边框与落印硬影）。`paper` / `porcelain` 随色彩 `tone`（暖/冷/中性）微调底色色温，`seal` 锁死纯净灰阶。
3. **色彩 `palette`**：`'auto'`（跟随当天 24 节气）、静态中国风预设、以及**直接锁定 24 节气中的任意一色**（支持 `'solar-qingming'`、`'qingming'` 或中文 `'清明'`）。

## 分层入口

| 入口 | 说明 | 是否需要 JS |
|---|---|---|
| `@heshe/theme/tokens.css` | 三轴预编译静态 CSS 变量表（含字体栈与渐进 OKLCH 增强） | 否 |
| `@heshe/theme/ui.css` | 可选轻量 `.he-*` 基础控件层，圆角/毛玻璃/边框/硬影随质感自动切换 | 否 |
| `@heshe/theme/fonts.css` | 可选在线切片字体层（中文网字计划：霞鹜文楷 + Maple Mono NF CN，零 Google Fonts） | 否 |
| `@heshe/theme/index.css` | `tokens.css` + `ui.css` 合并版 | 否 |
| `@heshe/theme` | 核心引擎：`createThemeManager`、OKLab 插值与色彩工具、零依赖 24 节气算法、存储适配 | 是 |
| `@heshe/theme/auto` | 零配置初始化 + `data-he-set-mode` / `data-he-set-texture` / `data-he-set-palette` 声明式属性 | 是 |
| `@heshe/theme/picker` | 原生 Web Component `<he-theme-picker>`（含明暗、可选质感与 24 节气四季选色抽屉） | 是 |
| `@heshe/theme/atmosphere` | 可选中国风天象氛围引擎（精选 5 节气 + 4 节令 + 2 秘色，零依赖 Canvas 2D） | 是 |
| `@heshe/theme/vue` | Vue 3 `useTheme()` + `createThemePlugin()` | 是 |
| `@heshe/theme/svelte` | Svelte 4/5 标准 Store `createThemeStore()` | 是 |
| `@heshe/theme/tailwind` | Tailwind Preset `heThemePreset`（颜色 + 质感圆角 + 阴影） | 构建期 |

## 本地安装与预览

```bash
npm install file:../he-theme
```

在 `he-theme` 目录内：

```bash
npm run build   # 预编译 dist/tokens.css、dist/ui.css、dist/index.css
npm test        # 运行单测（含 2020-2035 节气与 tyme4ts 逐日校验）
npm run demo    # 启动主题介绍页（含 30 秒 24 节气 OKLab 连续流转动画）
```

## 快速示例

### 纯 CSS（零 JS）

```html
<html lang="zh-CN" data-he-mode="light" data-he-texture="paper" data-he-palette="solar-qingming" data-he-tone="cool">
  <head>
    <link rel="stylesheet" href="@heshe/theme/index.css" />
  </head>
  <body class="he-app">
    <div class="he-card"><button class="he-btn he-btn-primary">清明 · 桐绿</button></div>
  </body>
</html>
```

### 原生 JS（如 `he-otp` 锁定墨印质感）

```js
import '@heshe/theme/index.css';
import { createThemeManager } from '@heshe/theme';
import '@heshe/theme/picker';

const theme = createThemeManager({
  defaultMode: 'auto',
  defaultTexture: 'seal',
  allowedTextures: ['seal'],
  defaultPalette: 'auto',
});
theme.init();

// 也可直接锁定某个节气主题色
theme.setPalette('清明');
```

### Vue 3

```js
import { createApp } from 'vue';
import '@heshe/theme/tokens.css';
import '@heshe/theme/picker';
import { createThemePlugin } from '@heshe/theme/vue';
import App from './App.vue';

createApp(App)
  .use(createThemePlugin({ defaultTexture: 'paper' }))
  .mount('#app');
```

### Svelte 4 / 5

```js
import '@heshe/theme/tokens.css';
import '@heshe/theme/picker';
import { createThemeManager } from '@heshe/theme';
import { createThemeStore } from '@heshe/theme/svelte';

export const manager = createThemeManager({ defaultTexture: 'porcelain' });
manager.init();
export const theme = createThemeStore(manager);
```

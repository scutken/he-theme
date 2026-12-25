# 合社色谱 · @heshe/theme

面向合社系列与现代 Web / uTools 应用的中国风二十四节气主题系统。采用 **「明暗 (`mode`) × 质感 (`texture`) × 色彩 (`palette`)」三轴正交结构**，CSS 优先、零运行时依赖，支持 **纯 CSS、原生 JS、Vue 3、Svelte 4/5 与 Tailwind**。

## 目录结构

```text
he-theme/
├── src/                  # 零依赖核心源码（ESM）
│   ├── index.js          # 统一导出入口
│   ├── presets.js        # 传统九色 + 24 节气 + 4 传统节令 + 2 隐藏秘色
│   ├── textures.js       # 三境材质配方：宣笺 / 瓷釉 / 墨印
│   ├── tokens.js         # 三轴 CSS 变量计算引擎（双轨亮/暗 WCAG AA 校准）
│   ├── manager.js        # 框架无关主题控制器（持久化、悬停预览、连续插值）
│   ├── solar-term.js     # 零依赖二十四节气计算（与 tyme4ts 2020–2035 逐日对齐）
│   ├── color.js          # sRGB / OKLab 混色与可读前景色工具
│   ├── storage.js        # localStorage / uTools dbStorage 自动适配
│   ├── auto.js           # 声明式 data-he-* 属性零代码绑定
│   ├── picker.js         # 原生 Web Component <he-theme-picker>
│   ├── atmosphere.js     # 精选天象微景引擎（Canvas 2D，按需启用）
│   ├── vue.js            # Vue 3 插件与 useTheme()
│   ├── svelte.js         # Svelte Readable Store
│   ├── tailwind.js       # Tailwind CSS Preset
│   └── styles/           # UI 基础样式
├── dist/                 # 预编译静态 CSS（runtime.css / tokens.css / ui.css / index.css）
├── types/                # 全模块 TypeScript 类型声明
├── demo/                 # 「合社色谱」交互展卷页（3D 星盘、三境横滑、六册色谱）
├── docs/                 # 视觉设计定稿规范（visual-spec.md）
├── scripts/              # CSS 预编译、静态站点打包与本地预览服务
└── tests/                # 节点单测（含 38 套配色 × 3 质感 × 昼夜 WCAG AA 校验）
```

## 设计架构

### 1. 三轴正交

- **明暗 `mode`**：`light`（昼）/ `dark`（夜）/ `auto`（随系统）。自动同步 `data-he-mode`、`.dark` 类与 `color-scheme`。
- **质感 `texture`**：
  - `paper`（**宣笺**）：哑光宣纸纤维肌理、微染纸底与温润圆角，适合日历与长文阅读。
  - `porcelain`（**瓷釉**）：半透毛玻璃釉面、顶边亮釉高光与随色柔影，呈现器物通透感。
  - `seal`（**墨印**）：纯灰零背景染色、2px 实墨边框、3px 锐角与雕版落印硬影，适合高频工具。
- **色彩 `palette`**：
  - `auto`（四时流转）：按当天公历日期自动对应二十四节气。
  - **8 套静态传统色**：朱砂、琥珀、鎏金、竹青、天青、黛蓝、紫檀、以及阴阳一体的水墨（昼为月白、夜为玄墨）。
  - **24 节气单色锁定**：支持 `solar-qingming`、`qingming` 或中文 `清明` 直接锁定任意一气。
  - **岁时节令与隐藏秘色**：岁朝、上元、端午、中秋四套节令色，外加千里江山、汝窑天青两款彩蛋色。

每套配色拆分为四轨语义锚点：`swatch`（本色）、`fill`（主填充）、`ink`（强调墨字）与 `seal`（双色点睛印泥），亮/暗双轨均通过 **WCAG AA（≥ 4.5:1）** 对比度测试。

### 2. 零外联字体栈与精选天象

- **零外联字体栈**：`--he-font-body` / `--he-font-display` / `--he-font-mono` 内置纯系统跨平台字体栈（正文系统黑体、展示楷/宋体、等宽 `ui-monospace`），不绑定任何第三方在线字体 CDN，满足 uTools / 离线环境零外联要求；宿主若需定制字体（如 `demo/index.html` 的霞鹜文楷 + Maple Mono），覆写 `--he-font-*` 即可。
- **天象氛围（可选）**：`@heshe/theme/atmosphere` 仅在精选 **5 个节气**（惊蛰、清明、大暑、寒露、大雪）、**4 个传统节令** 与 **2 款秘色** 激活细微动效，其余节气静谧留白；支持 `manager.toggleMotion()` 二态开关，并自动响应系统「减少动态」。

## 导出入口

| 入口 | 用途 | 运行时 JS |
|---|---|---|
| `@heshe/theme/runtime.css` | **JS/Vue/Svelte 推荐**：仅 `@property` 与最简明暗兜底（~1.5 KB） | 是 |
| `@heshe/theme/tokens.css` | **纯 CSS 零 JS 专用**：三轴全量预编译静态变量表（~148 KB） | 否 |
| `@heshe/theme/ui.css` | 轻量 `.he-*` 基础控件（按钮、卡片、徽章、输入框、顶丝） | 否 |
| `@heshe/theme/index.css` | `tokens.css` + `ui.css` 合并版（纯 CSS 零 JS 专用） | 否 |
| `@heshe/theme` | 主题控制器、节气算法、OKLab 插值与色彩工具 | 是 |
| `@heshe/theme/auto` | 零配置初始化与 `data-he-set-*` / `data-he-toggle-*` 声明式交互 | 是 |
| `@heshe/theme/picker` | 原生 Web Component `<he-theme-picker>` 拾色抽屉 | 是 |
| `@heshe/theme/atmosphere` | 精选天象微景 Canvas 引擎 | 是 |
| `@heshe/theme/vue` | Vue 3 `createThemePlugin()` / `useTheme()` | 是 |
| `@heshe/theme/svelte` | Svelte `createThemeStore()` | 是 |
| `@heshe/theme/tailwind` | Tailwind Preset `heThemePreset` | 构建期 |

## 快速接入

### 安装

```bash
npm install github:scutken/he-theme#v0.3.0
```

### 纯 CSS（零 JS）

```html
<html lang="zh-CN" data-he-mode="light" data-he-texture="paper" data-he-palette="solar-qingming" data-he-tone="cool">
  <head>
    <link rel="stylesheet" href="@heshe/theme/index.css" />
  </head>
  <body class="he-app">
    <div class="he-card">
      <span class="he-badge">桐始华</span>
      <button class="he-btn he-btn-primary">清明 · 桐叶绿</button>
    </div>
  </body>
</html>
```

### 原生 JS（如工具类应用锁定墨印质感）

```js
import '@heshe/theme/runtime.css';
import '@heshe/theme/ui.css';
import { createThemeManager } from '@heshe/theme';
import '@heshe/theme/picker';

const theme = createThemeManager({
  defaultMode: 'auto',
  defaultTexture: 'seal',
  allowedTextures: ['seal'],
  defaultPalette: 'auto',
  bootSnapshotKey: 'he-theme-boot',
});
theme.init();

// 锁定任意节气或传统色
theme.setPalette('冬至');
```

### Vue 3

```js
import { createApp } from 'vue';
import '@heshe/theme/runtime.css';
import '@heshe/theme/picker';
import { createThemePlugin } from '@heshe/theme/vue';
import App from './App.vue';

createApp(App)
  .use(createThemePlugin({ defaultTexture: 'paper', bootSnapshotKey: 'he-theme-boot' }))
  .mount('#app');
```

### Svelte 4 / 5

```js
import '@heshe/theme/runtime.css';
import '@heshe/theme/picker';
import { createThemeManager } from '@heshe/theme';
import { createThemeStore } from '@heshe/theme/svelte';

export const manager = createThemeManager({ defaultTexture: 'porcelain', bootSnapshotKey: 'he-theme-boot' });
manager.init();
export const theme = createThemeStore(manager);
```

### 首屏防闪白（配合 `runtime.css` + `bootSnapshotKey`）

在 `<head>` 中加入极简内联脚本即可在 CSS/JS 启动前同步恢复上次主题色（同时兼容 Web 与 uTools）：

```html
<script>
  (function () {
    try {
      var s = JSON.parse(localStorage.getItem('he-theme-boot') || 'null');
      if (!s) return;
      var r = document.documentElement;
      var dk = s.c === 'dark' || (s.c === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches) || (!s.c && s.m === 'dark');
      r.setAttribute('data-he-mode', dk ? 'dark' : 'light');
      if (s.t) r.setAttribute('data-he-texture', s.t);
      if (s.p) r.setAttribute('data-he-palette', s.p);
      if (s.d && dk) r.setAttribute('data-he-deep-dark', 'true');
      r.classList.toggle('dark', dk);
      r.classList.toggle('light', !dk);
      r.style.colorScheme = dk ? 'dark' : 'light';
      if (s.v && s.m === (dk ? 'dark' : 'light')) {
        for (var k in s.v) if (s.v[k]) r.style.setProperty(k, s.v[k]);
      }
    } catch (e) {}
  })();
</script>
```

## 本地开发与静态部署

```bash
npm run build       # 预编译 dist/*.css
npm test            # 运行全部单测（含 1,140 项 WCAG AA 与 2020–2035 节气校验）
npm run demo        # 启动本地展卷预览 http://127.0.0.1:4178
npm run build:site  # 打包独立静态展卷到 site/（供 EdgeOne Pages 等托管直接部署）
```

### 腾讯云 EdgeOne Pages 部署参数

- **构建命令**：`npm run build:site`
- **输出目录**：`site`
- **Node 版本**：`>= 20`（零外部 npm 依赖，构建耗时 < 1 秒）
- **自定义域名**：在 Cloudflare DNS 添加 `CNAME` 指向 EdgeOne 分配的接入域名，代理状态设为 **仅 DNS（灰云）** 以便 EdgeOne 自动签发 HTTPS 证书并直连全球边缘节点。

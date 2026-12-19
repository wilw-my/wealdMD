# wealdMD — 桌面 Markdown 渲染器

一个轻量、优雅的桌面 Markdown 编辑器 / 渲染器，基于 Electron 构建。支持分屏实时预览、代码高亮，以及一键导出 HTML / PDF。

## 功能特性

- **分屏实时预览**：左侧编辑、右侧即时渲染，可拖拽分隔条调整比例
- **GitHub 风格 Markdown（GFM）**：表格、任务列表、引用、删除线等完整支持
- **代码块语法高亮**：基于 highlight.js，自动识别语言
- **三种视图模式**：编辑 / 分屏 / 预览，`Ctrl + 1 / 2 / 3` 一键切换
- **完整的文件操作**：新建、打开、保存、另存为，未保存修改关闭前有确认提示
- **导出**：一键导出独立 HTML 或 PDF（样式内联，可离线打开）
- **自定义启动屏**：启动时展示 WEALD logo
- **默认示例文档**：启动自动打开 `example.md`
- **状态栏统计**：实时显示字数、行数与未保存标记

## 技术栈

- [Electron](https://www.electronjs.org/) 33
- [marked](https://marked.js.org/) — Markdown 解析
- [highlight.js](https://highlightjs.org/) — 代码高亮
- [electron-builder](https://www.electron.build/) — 打包分发

## 快速开始

### 直接使用（无需安装）

下载 `bin/Markdown渲染器.exe`（便携版，约 71MB），双击即可运行，无需安装 Node.js 环境。

### 从源码运行

```bash
npm install
npm start
```

### 打包为 exe

```bash
npm run dist
```

产物输出到 `bin/` 目录。若打包时下载 Electron / NSIS 工具缓慢，可先配置国内镜像：

```bash
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
export ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
```

## 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Ctrl + O` | 打开文件 |
| `Ctrl + S` | 保存 |
| `Ctrl + Shift + S` | 另存为 |
| `Ctrl + N` | 新建 |
| `Ctrl + Shift + E` | 导出 HTML |
| `Ctrl + Shift + P` | 导出 PDF |
| `Ctrl + 1 / 2 / 3` | 切换 编辑 / 分屏 / 预览 模式 |

## 目录结构

```
wealdMD/
├── main.js            主进程（窗口、菜单、文件操作、导出）
├── preload.js         IPC 桥接
├── renderer/          渲染进程
│   ├── index.html     界面结构
│   ├── style.css      应用 UI 样式
│   ├── markdown.css   Markdown 正文样式
│   ├── renderer.js    渲染逻辑
│   ├── splash.html    启动屏
│   └── vendor/        第三方库（marked / highlight.js）
├── build/icon.ico     应用图标
├── example.md         默认示例文档
└── bin/               打包产物（exe）
```

## 许可证

[MIT](./LICENSE)

const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// 禁用 GPU 硬件加速：在无 GPU / 远程桌面 / 受限沙箱环境下避免 GPU 进程崩溃
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');
// 仅在 Windows 沙箱环境下禁用 Chromium 沙箱；Linux/macOS 保留沙箱更安全
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('no-sandbox');
}

let mainWindow = null;
let splashWindow = null;  // 启动屏窗口
let dirty = false;        // 是否存在未保存修改
let forceClose = false;   // 确认“不保存”后强制关闭
let startupFilePath = null; // 命令行传入的文件路径

// 从命令行参数中解析文件路径（支持 `wealdMD.exe file.md` 方式直接打开）
function parseFileArg(argv) {
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg || arg === '.' || arg.startsWith('-')) continue;
    if (arg.endsWith('.asar')) continue;
    try {
      if (fs.existsSync(arg)) return path.resolve(arg);
    } catch (_) { /* ignore */ }
  }
  return null;
}

// ---------- 启动屏 ----------
function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 280,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  splashWindow.loadFile(path.join(__dirname, 'renderer', 'splash.html'));
  splashWindow.once('ready-to-show', () => {
    if (splashWindow) splashWindow.show();
  });
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function createWindow() {
  const startTime = Date.now();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 720,
    minHeight: 480,
    title: 'wealdMD',
    backgroundColor: '#ffffff',
    show: false, // 先隐藏，等启动屏结束再显示
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // 主窗口就绪后，切换掉启动屏
  mainWindow.once('ready-to-show', () => {
    if (splashWindow) {
      // 让启动屏至少显示一小段时间，避免一闪而过
      const minSplash = 1200;
      const wait = Math.max(0, minSplash - (Date.now() - startTime));
      setTimeout(() => {
        if (mainWindow) mainWindow.show();
        if (splashWindow) { splashWindow.close(); splashWindow = null; }
      }, wait);
    } else {
      mainWindow.show();
    }
  });

  mainWindow.on('close', (e) => {
    if (forceClose) return;      // 已确认，放行
    if (!dirty) return;          // 没有未保存修改，放行
    e.preventDefault();

    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      title: '未保存的修改',
      message: '当前文档有未保存的修改。',
      detail: '是否在关闭前保存？',
      buttons: ['保存', '不保存', '取消'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });

    if (choice === 0) {
      // 保存后关闭
      mainWindow.webContents.send('menu', 'save-then-close');
    } else if (choice === 1) {
      forceClose = true;
      mainWindow.close();
    }
    // choice === 2 → 取消，什么都不做
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    forceClose = false;
  });
}

// ---------- 应用菜单 ----------
function buildMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: '文件',
      submenu: [
        {
          label: '新建',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu', 'new'),
        },
        {
          label: '打开…',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow.webContents.send('menu', 'open'),
        },
        { type: 'separator' },
        {
          label: '保存',
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.send('menu', 'save'),
        },
        {
          label: '另存为…',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu', 'save-as'),
        },
        { type: 'separator' },
        {
          label: '导出为 HTML…',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => mainWindow.webContents.send('menu', 'export-html'),
        },
        {
          label: '导出为 PDF…',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => mainWindow.webContents.send('menu', 'export-pdf'),
        },
        { type: 'separator' },
        isMac ? { role: 'close', label: '关闭窗口' } : { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '视图',
      submenu: [
        {
          label: '编辑模式',
          accelerator: 'CmdOrCtrl+1',
          click: () => mainWindow.webContents.send('menu', 'mode-edit'),
        },
        {
          label: '分屏模式',
          accelerator: 'CmdOrCtrl+2',
          click: () => mainWindow.webContents.send('menu', 'mode-split'),
        },
        {
          label: '预览模式',
          accelerator: 'CmdOrCtrl+3',
          click: () => mainWindow.webContents.send('menu', 'mode-preview'),
        },
        { type: 'separator' },
        { role: 'reload', label: '重新加载' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
      ],
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于',
              message: 'wealdMD',
              detail:
                '一个轻量的桌面 Markdown 渲染器。\n\n功能：\n  · 分屏实时预览\n  · 代码高亮（highlight.js）\n  · 导出 HTML / PDF\n\n快捷键：\n  Ctrl+O       打开文件\n  Ctrl+S       保存\n  Ctrl+Shift+S 另存为\n  Ctrl+1/2/3   切换 编辑/分屏/预览 模式',
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- 文件操作 ----------
async function handleOpenFile() {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: '打开 Markdown 文件',
    filters: [
      { name: 'Markdown 文件', extensions: ['md', 'markdown', 'txt'] },
      { name: '所有文件', extensions: ['*'] },
    ],
    properties: ['openFile'],
  });
  if (canceled || filePaths.length === 0) return null;

  const filePath = filePaths[0];
  const content = fs.readFileSync(filePath, 'utf-8');
  return { filePath, content };
}

function handleSaveFile(filePath, content) {
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

async function handleSaveAs(content, defaultName) {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '保存 Markdown 文件',
    defaultPath: defaultName || '未命名.md',
    filters: [{ name: 'Markdown 文件', extensions: ['md'] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

async function handleExportHtml(html, defaultName) {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '导出为 HTML',
    defaultPath: (defaultName || 'document') + '.html',
    filters: [{ name: 'HTML 文件', extensions: ['html'] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, html, 'utf-8');
  return filePath;
}

async function handleExportPdf(html, defaultName) {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '导出为 PDF',
    defaultPath: (defaultName || 'document') + '.pdf',
    filters: [{ name: 'PDF 文件', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return null;

  const tmpPath = path.join(app.getPath('temp'), 'wealdmd-print.html');
  fs.writeFileSync(tmpPath, html, 'utf-8');

  const printWin = new BrowserWindow({
    width: 900,
    height: 1200,
    show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });

  await printWin.loadFile(tmpPath);
  const data = await printWin.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { marginType: 'default' },
  });
  fs.writeFileSync(filePath, data);
  printWin.destroy();
  try { fs.unlinkSync(tmpPath); } catch (_) { /* ignore */ }

  return filePath;
}

// ---------- 默认示例文档 ----------
function getDefaultDocPath() {
  // 打包后 example.md 位于 resources/ 目录；开发模式下位于项目根目录
  const base = app.isPackaged ? process.resourcesPath : __dirname;
  return path.join(base, 'example.md');
}

// ---------- IPC 注册 ----------
function registerIpc() {
  // 默认打开 example.md（实际存在的示例文档）
  ipcMain.handle('get-default-doc', () => {
    const filePath = getDefaultDocPath();
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return { filePath, content };
    } catch (_) {
      return { filePath: null, content: '' };
    }
  });

  // 命令行启动时传入的文件路径
  ipcMain.handle('get-startup-file', () => startupFilePath);

  // 按路径打开文件（命令行 / 二次启动传入）
  ipcMain.handle('open-file-by-path', (_e, filePath) => {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return { filePath, content };
    } catch (_) {
      return null;
    }
  });

  ipcMain.handle('open-file', () => handleOpenFile());
  ipcMain.handle('save-file', (_e, filePath, content) => handleSaveFile(filePath, content));
  ipcMain.handle('save-file-as', (_e, content, defaultName) => handleSaveAs(content, defaultName));
  ipcMain.handle('export-html', (_e, html, defaultName) => handleExportHtml(html, defaultName));
  ipcMain.handle('export-pdf', (_e, html, defaultName) => handleExportPdf(html, defaultName));

  // 读取用于导出的样式表（代码高亮主题 + Markdown 正文样式）
  ipcMain.handle('read-styles', () => {
    const github = fs.readFileSync(
      path.join(__dirname, 'renderer', 'vendor', 'github.min.css'),
      'utf-8'
    );
    const markdown = fs.readFileSync(
      path.join(__dirname, 'renderer', 'markdown.css'),
      'utf-8'
    );
    return { github, markdown };
  });

  // 渲染进程维护 dirty 状态，通知主进程
  ipcMain.on('set-dirty', (_e, value) => {
    dirty = !!value;
  });

  // 更新窗口标题
  ipcMain.on('update-title', (_e, title) => {
    if (mainWindow) mainWindow.setTitle(title);
  });

  // 保存后关闭（save-then-close 流程）
  ipcMain.on('request-close-window', () => {
    forceClose = true;
    if (mainWindow) mainWindow.close();
  });
}

// 解析命令行参数（支持 `wealdMD.exe file.md` 直接打开文件）
startupFilePath = parseFileArg(process.argv);

// 单实例：再次运行 `wealdMD.exe file.md` 时，把文件传给已运行的实例
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const filePath = parseFileArg(argv);
    if (filePath && mainWindow) {
      mainWindow.webContents.send('open-file-path', filePath);
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerIpc();
    buildMenu();
    createSplashWindow();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

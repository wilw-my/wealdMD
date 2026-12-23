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

// ---------- 国际化 ----------
let currentLang = 'zh-CN';
let localeDict = null; // 主进程语言字典（菜单 / 对话框）

function loadLocaleDict(lang) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'renderer', 'locales', lang + '.json'), 'utf-8'));
  } catch (_) {
    try {
      return JSON.parse(fs.readFileSync(path.join(__dirname, 'renderer', 'locales', 'zh-CN.json'), 'utf-8'));
    } catch (_) {
      return {};
    }
  }
}

function t(key) {
  const v = key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), localeDict);
  return v === undefined ? key : v;
}

function applyLanguage(lang, notifyRenderer) {
  currentLang = lang;
  localeDict = loadLocaleDict(lang);
  buildMenu();
  if (notifyRenderer && mainWindow) {
    mainWindow.webContents.send('language-changed', lang);
  }
}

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
      title: t('dialog.unsavedTitle'),
      message: t('dialog.unsavedMessage'),
      detail: t('dialog.unsavedDetail'),
      buttons: [t('dialog.save'), t('dialog.dontSave'), t('dialog.cancel')],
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
      label: t('menu.file'),
      submenu: [
        {
          label: t('menu.new'),
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu', 'new'),
        },
        {
          label: t('menu.open'),
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow.webContents.send('menu', 'open'),
        },
        { type: 'separator' },
        {
          label: t('menu.save'),
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.send('menu', 'save'),
        },
        {
          label: t('menu.saveAs'),
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu', 'save-as'),
        },
        { type: 'separator' },
        {
          label: t('menu.exportHtml'),
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => mainWindow.webContents.send('menu', 'export-html'),
        },
        {
          label: t('menu.exportPdf'),
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => mainWindow.webContents.send('menu', 'export-pdf'),
        },
        { type: 'separator' },
        isMac ? { role: 'close', label: t('menu.close') } : { role: 'quit', label: t('menu.quit') },
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        {
          label: t('menu.editMode'),
          accelerator: 'CmdOrCtrl+1',
          click: () => mainWindow.webContents.send('menu', 'mode-edit'),
        },
        {
          label: t('menu.splitMode'),
          accelerator: 'CmdOrCtrl+2',
          click: () => mainWindow.webContents.send('menu', 'mode-split'),
        },
        {
          label: t('menu.previewMode'),
          accelerator: 'CmdOrCtrl+3',
          click: () => mainWindow.webContents.send('menu', 'mode-preview'),
        },
        { type: 'separator' },
        { role: 'reload', label: t('menu.reload') },
        { role: 'toggleDevTools', label: t('menu.devTools') },
        { type: 'separator' },
        { role: 'resetZoom', label: t('menu.resetZoom') },
        { role: 'zoomIn', label: t('menu.zoomIn') },
        { role: 'zoomOut', label: t('menu.zoomOut') },
      ],
    },
    {
      label: t('menu.language'),
      submenu: [
        { label: t('lang.zh-CN'), type: 'radio', checked: currentLang === 'zh-CN', click: () => applyLanguage('zh-CN', true) },
        { label: t('lang.zh-TW'), type: 'radio', checked: currentLang === 'zh-TW', click: () => applyLanguage('zh-TW', true) },
        { label: t('lang.en'), type: 'radio', checked: currentLang === 'en', click: () => applyLanguage('en', true) },
        { label: t('lang.ja'), type: 'radio', checked: currentLang === 'ja', click: () => applyLanguage('ja', true) },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        {
          label: t('menu.about'),
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: t('dialog.aboutTitle'),
              message: 'wealdMD',
              detail: t('dialog.aboutDetail'),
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
    title: t('dialog.openTitle'),
    filters: [
      { name: t('filter.markdown'), extensions: ['md', 'markdown', 'txt'] },
      { name: t('filter.all'), extensions: ['*'] },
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
    title: t('dialog.saveTitle'),
    defaultPath: defaultName || (t('status.unnamed') + '.md'),
    filters: [{ name: t('filter.markdown'), extensions: ['md'] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

async function handleExportHtml(html, defaultName) {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: t('dialog.exportHtmlTitle'),
    defaultPath: (defaultName || 'document') + '.html',
    filters: [{ name: t('filter.html'), extensions: ['html'] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, html, 'utf-8');
  return filePath;
}

async function handleExportPdf(html, defaultName) {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: t('dialog.exportPdfTitle'),
    defaultPath: (defaultName || 'document') + '.pdf',
    filters: [{ name: t('filter.pdf'), extensions: ['pdf'] }],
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
  // 语言文件
  ipcMain.handle('get-locale', (_e, lang) => loadLocaleDict(lang));

  // 切换语言（渲染进程发起）
  ipcMain.on('set-language', (_e, lang) => {
    applyLanguage(lang, false);
  });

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
    applyLanguage('zh-CN', false);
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

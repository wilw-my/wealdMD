const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mdAPI', {
  // 打开文件 → { filePath, content } | null
  openFile: () => ipcRenderer.invoke('open-file'),

  // 保存到指定路径
  saveFile: (filePath, content) => ipcRenderer.invoke('save-file', filePath, content),

  // 另存为
  saveFileAs: (content, defaultName) => ipcRenderer.invoke('save-file-as', content, defaultName),

  // 导出 HTML
  exportHtml: (html, defaultName) => ipcRenderer.invoke('export-html', html, defaultName),

  // 导出 PDF
  exportPdf: (html, defaultName) => ipcRenderer.invoke('export-pdf', html, defaultName),

  // 读取用于导出的样式表
  readStyles: () => ipcRenderer.invoke('read-styles'),

  // 读取默认示例文档 example.md
  getDefaultDoc: () => ipcRenderer.invoke('get-default-doc'),

  // 读取语言文件
  getLocale: (lang) => ipcRenderer.invoke('get-locale', lang),

  // 通知主进程切换语言（重建菜单）
  setLanguage: (lang) => ipcRenderer.send('set-language', lang),

  // 监听主进程的语言切换（菜单切换语言时）
  onLanguageChanged: (callback) => {
    const listener = (_event, lang) => callback(lang);
    ipcRenderer.on('language-changed', listener);
    return () => ipcRenderer.removeListener('language-changed', listener);
  },

  // 命令行传入的启动文件路径
  getStartupFile: () => ipcRenderer.invoke('get-startup-file'),

  // 按路径打开文件
  openFileByPath: (filePath) => ipcRenderer.invoke('open-file-by-path', filePath),

  // 监听主进程传来的“用命令行打开文件”事件
  onOpenFilePath: (callback) => {
    const listener = (_event, filePath) => callback(filePath);
    ipcRenderer.on('open-file-path', listener);
    return () => ipcRenderer.removeListener('open-file-path', listener);
  },

  // 通知主进程未保存状态
  setDirty: (value) => ipcRenderer.send('set-dirty', value),

  // 更新窗口标题
  updateTitle: (title) => ipcRenderer.send('update-title', title),

  // 请求关闭窗口（保存后关闭）
  requestCloseWindow: () => ipcRenderer.send('request-close-window'),

  // 监听应用菜单事件
  onMenu: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('menu', listener);
    return () => ipcRenderer.removeListener('menu', listener);
  },
});

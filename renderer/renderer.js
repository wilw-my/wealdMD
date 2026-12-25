'use strict';

// ---------- DOM ----------
const editor = document.getElementById('editor');
const preview = document.getElementById('preview');
const editorPane = document.getElementById('editor-pane');
const workspace = document.querySelector('.workspace');
const divider = document.getElementById('divider');
const statusFile = document.getElementById('status-file');
const statusWords = document.getElementById('status-words');
const statusLines = document.getElementById('status-lines');

// ---------- 状态 ----------
let currentFilePath = null; // 当前文件绝对路径（null 表示新文档）
let dirty = false;          // 是否存在未保存修改

// ---------- 国际化 ----------
let i18n = {};              // 当前语言字典
let currentLang = 'zh-CN';  // 当前语言
const LANG_STORAGE_KEY = 'wealdMD.lang';

function t(key) {
  const v = key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), i18n);
  return v === undefined ? key : v;
}

function applyLocale() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}

async function loadLocale(lang) {
  const dict = await window.mdAPI.getLocale(lang);
  i18n = dict || {};
  currentLang = lang;
  applyLocale();
  updateTitle();
  updateStatus();
}

function setLanguage(lang) {
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  window.mdAPI.setLanguage(lang);
  loadLocale(lang);
}

// ---------- 主题 ----------
const THEME_STORAGE_KEY = 'wealdMD.theme';

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.body.classList.toggle('theme-dark', isDark);
  document.getElementById('hljs-light').disabled = isDark;
  document.getElementById('hljs-dark').disabled = !isDark;
}

function toggleTheme() {
  const isDark = document.body.classList.contains('theme-dark');
  const next = isDark ? 'light' : 'dark';
  localStorage.setItem(THEME_STORAGE_KEY, next);
  applyTheme(next);
}

// ---------- 大纲目录 ----------
const tocPanel = document.getElementById('toc-panel');
const tocContent = document.getElementById('toc-content');

function buildToc() {
  const headings = Array.from(preview.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  if (headings.length === 0) {
    tocContent.innerHTML = '';
    return;
  }
  tocContent.innerHTML = headings.map((h, i) => {
    const level = parseInt(h.tagName.charAt(1), 10);
    return '<a class="toc-item toc-level-' + level + '" data-idx="' + i + '">' + escapeHtml(h.textContent.trim()) + '</a>';
  }).join('');
  tocContent.querySelectorAll('.toc-item').forEach((item) => {
    item.addEventListener('click', () => {
      headings[parseInt(item.dataset.idx, 10)].scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

// ---------- marked 配置 ----------
marked.use({ gfm: true, breaks: true });

// ---------- 工具函数 ----------
function basename(p) {
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1];
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function deriveName() {
  const m = editor.value.match(/^#\s+(.+)$/m);
  return (m && m[1] ? m[1].trim() : '未命名');
}

function baseName() {
  if (currentFilePath) return basename(currentFilePath).replace(/\.(md|markdown|txt)$/i, '');
  return deriveName() || 'document';
}

// ---------- 渲染预览 ----------
function renderPreview() {
  let html;
  try {
    html = marked.parse(editor.value);
  } catch (err) {
    html = '<pre style="color:#d1242f">' + escapeHtml(err.message) + '</pre>';
  }
  preview.innerHTML = html;

  // 代码块高亮
  preview.querySelectorAll('pre code').forEach((block) => {
    try {
      if (block.className && block.className.indexOf('language-') !== -1) {
        hljs.highlightElement(block);
      } else {
        const result = hljs.highlightAuto(block.textContent);
        block.innerHTML = result.value;
        block.classList.add('hljs');
      }
    } catch (_) {
      /* 高亮失败则保留原始内容 */
    }
  });

  buildToc();
}

// ---------- 状态更新 ----------
function setDirty(value) {
  dirty = value;
  window.mdAPI.setDirty(value);
  updateTitle();
  updateStatus();
}

function updateTitle() {
  const base = currentFilePath ? basename(currentFilePath) : t('status.unnamed');
  const mark = dirty ? '● ' : '';
  window.mdAPI.updateTitle(mark + base + ' - wealdMD');
}

function updateStatus() {
  const base = currentFilePath ? basename(currentFilePath) : t('status.unnamed');
  statusFile.textContent = base;
  statusFile.classList.toggle('dirty', dirty);

  const text = editor.value;
  const chars = text.replace(/\s/g, '').length;
  const lines = text.length === 0 ? 0 : text.split('\n').length;
  statusWords.textContent = chars + ' ' + t('status.words');
  statusLines.textContent = lines + ' ' + t('status.lines');
}

// ---------- 文件操作 ----------
async function newDoc() {
  editor.value = '';
  currentFilePath = null;
  renderPreview();
  setDirty(false);
  editor.focus();
}

async function openFile() {
  const result = await window.mdAPI.openFile();
  if (!result) return;
  currentFilePath = result.filePath;
  editor.value = result.content;
  renderPreview();
  setDirty(false);
  updateStatus();
  editor.focus();
}

// 直接打开指定路径的文件（命令行 `wealdMD.exe file.md` 或二次启动传入）
async function openFileByPath(filePath) {
  const result = await window.mdAPI.openFileByPath(filePath);
  if (!result) return;
  currentFilePath = result.filePath;
  editor.value = result.content;
  renderPreview();
  setDirty(false);
  updateStatus();
  editor.focus();
}

async function save() {
  if (currentFilePath) {
    await window.mdAPI.saveFile(currentFilePath, editor.value);
    setDirty(false);
  } else {
    await saveAs();
  }
}

async function saveAs() {
  const path = await window.mdAPI.saveFileAs(editor.value, baseName() + '.md');
  if (!path) return;
  currentFilePath = path;
  setDirty(false);
  updateStatus();
}

async function saveThenClose() {
  if (currentFilePath) {
    await window.mdAPI.saveFile(currentFilePath, editor.value);
    setDirty(false);
  } else {
    const path = await window.mdAPI.saveFileAs(editor.value, baseName() + '.md');
    if (!path) return; // 用户取消保存，则不关闭
    currentFilePath = path;
    setDirty(false);
  }
  window.mdAPI.requestCloseWindow();
}

// ---------- 导出 ----------
async function buildExportHtml() {
  const styles = await window.mdAPI.readStyles();
  const bodyHtml = preview.innerHTML;
  const title = baseName() || '文档';
  return [
    '<!DOCTYPE html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="UTF-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '  <title>' + escapeHtml(title) + '</title>',
    '  <style>' + styles.github + '</style>',
    '  <style>' + styles.markdown + '</style>',
    '</head>',
    '<body style="margin:0;padding:24px 32px;background:#ffffff;">',
    '  <article class="markdown-body">',
    bodyHtml,
    '  </article>',
    '</body>',
    '</html>',
  ].join('\n');
}

async function exportHtml() {
  const html = await buildExportHtml();
  await window.mdAPI.exportHtml(html, baseName());
}

async function exportPdf() {
  const html = await buildExportHtml();
  await window.mdAPI.exportPdf(html, baseName());
}

// ---------- 模式切换 ----------
function setMode(mode) {
  document.body.className = 'mode-' + mode;
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

// ---------- 事件绑定 ----------
function onInput() {
  renderPreview();
  if (!dirty) setDirty(true); else updateStatus();
}

editor.addEventListener('input', onInput);

// Tab 键插入缩进
editor.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.value = editor.value.substring(0, start) + '  ' + editor.value.substring(end);
    editor.selectionStart = editor.selectionEnd = start + 2;
    onInput();
  }
});

// 工具栏按钮
document.getElementById('btn-new').addEventListener('click', newDoc);
document.getElementById('btn-open').addEventListener('click', openFile);
document.getElementById('btn-save').addEventListener('click', save);
document.getElementById('btn-save-as').addEventListener('click', saveAs);
document.getElementById('btn-export-html').addEventListener('click', exportHtml);
document.getElementById('btn-export-pdf').addEventListener('click', exportPdf);
document.getElementById('btn-theme').addEventListener('click', toggleTheme);
document.getElementById('btn-toc').addEventListener('click', () => tocPanel.classList.toggle('hidden'));

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

// 分隔条拖拽
divider.addEventListener('mousedown', (e) => {
  e.preventDefault();
  divider.classList.add('dragging');
  document.body.style.cursor = 'col-resize';

  const onMove = (ev) => {
    const rect = workspace.getBoundingClientRect();
    const min = 180;
    const max = rect.width - 180 - divider.offsetWidth;
    let w = ev.clientX - rect.left;
    w = Math.max(min, Math.min(max, w));
    editorPane.style.width = w + 'px';
  };
  const onUp = () => {
    divider.classList.remove('dragging');
    document.body.style.cursor = '';
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
  };
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
});

// 应用菜单事件
window.mdAPI.onMenu((action) => {
  switch (action) {
    case 'new': newDoc(); break;
    case 'open': openFile(); break;
    case 'save': save(); break;
    case 'save-as': saveAs(); break;
    case 'export-html': exportHtml(); break;
    case 'export-pdf': exportPdf(); break;
    case 'mode-edit': setMode('edit'); break;
    case 'mode-split': setMode('split'); break;
    case 'mode-preview': setMode('preview'); break;
    case 'save-then-close': saveThenClose(); break;
  }
});

// 键盘快捷键（编辑器内 Ctrl+Shift+E / P 等由菜单加速键覆盖，这里兜底 Ctrl+1/2/3）
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && !e.shiftKey && !e.altKey) {
    if (e.key === '1') { e.preventDefault(); setMode('edit'); }
    else if (e.key === '2') { e.preventDefault(); setMode('split'); }
    else if (e.key === '3') { e.preventDefault(); setMode('preview'); }
  }
});

// 示例内容已移至项目根目录的 example.md，启动时通过主进程读取

// ---------- 启动 ----------
async function loadDefaultDoc() {
  const { filePath, content } = await window.mdAPI.getDefaultDoc();
  if (filePath && content) {
    currentFilePath = filePath;
    editor.value = content;
  } else {
    currentFilePath = null;
    editor.value = '';
  }
  renderPreview();
  updateTitle();
  updateStatus();
}

// 优先打开命令行传入的文件；否则打开默认示例 example.md
async function loadStartup() {
  const startupFile = await window.mdAPI.getStartupFile();
  if (startupFile) {
    await openFileByPath(startupFile);
  } else {
    await loadDefaultDoc();
  }
}

// 语言选择器
const langSelect = document.getElementById('lang-select');
langSelect.addEventListener('change', (e) => setLanguage(e.target.value));

// 初始化：先加载语言，再加载文档
async function init() {
  const savedLang = localStorage.getItem(LANG_STORAGE_KEY) || 'zh-CN';
  langSelect.value = savedLang;
  await loadLocale(savedLang);
  window.mdAPI.setLanguage(savedLang);
  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || 'light');
  await loadStartup();
}

init();

// 主进程菜单切换语言时，同步渲染进程
window.mdAPI.onLanguageChanged((lang) => {
  langSelect.value = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  loadLocale(lang);
});

// 已运行实例接收命令行打开的后续文件
window.mdAPI.onOpenFilePath((filePath) => {
  openFileByPath(filePath);
});

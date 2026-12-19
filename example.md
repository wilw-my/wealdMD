# Markdown 渲染器

欢迎使用！这是一个桌面 Markdown 渲染器，支持**分屏实时预览**、代码高亮，以及导出 HTML / PDF。

## 功能一览

- 左侧编辑，右侧**实时预览**
- 支持 GitHub 风格 Markdown（GFM）
- 代码块语法高亮
- 导出为独立 HTML / PDF 文件

## 常用语法

### 1. 文本与强调

*斜体*、**粗体**、***粗斜体***，以及 `行内代码`，~~删除线~~。

> 这是一段引用。可以引用名言、注意事项等。

### 2. 列表

1. 有序列表第一项
2. 有序列表第二项
   - 嵌套无序列表
   - 另一个子项

任务列表：

- [x] 已完成的任务
- [ ] 待办事项

### 3. 代码块

```javascript
function greet(name) {
  console.log('Hello, ' + name + '!');
}
greet('World');
```

```python
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```

### 4. 表格

| 语言 | 用途 | 特点 |
| ---- | ---- | ---- |
| JavaScript | 前端 / 后端 | 生态庞大 |
| Python | 数据分析 / AI | 简洁易读 |
| Go | 后端服务 | 并发强大 |

### 5. 链接与图片

[访问 WorkBuddy](https://www.workbuddy.cn)

### 6. 分隔线

---

## 快捷键

- `Ctrl + O` 打开文件
- `Ctrl + S` 保存
- `Ctrl + 1 / 2 / 3` 切换编辑 / 分屏 / 预览模式

开始你的写作吧！

# 贡献指南

感谢你对 wealdMD 的关注！欢迎通过以下方式参与贡献。

## 报告问题

如果你发现了 bug 或有功能建议，请提交 Issue，并尽量包含：

- 操作系统与版本
- 复现步骤
- 预期行为与实际行为的差异
- 相关的截图或日志（如有）

## 提交代码

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/your-feature`
3. 提交改动：`git commit -m "feat: 描述你的改动"`
4. 推送到你的仓库：`git push origin feature/your-feature`
5. 发起 Pull Request

## 提交信息规范

建议使用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/) 风格：

- `feat:` 新功能
- `fix:` 修复 bug
- `docs:` 文档变更
- `style:` 代码格式（不影响逻辑）
- `refactor:` 重构
- `chore:` 构建 / 工具链等杂项

## 开发环境

```bash
npm install
npm start
```

打包：

```bash
npm run dist
```

## 代码风格

- 使用 2 空格缩进
- 字符串优先使用单引号（遵循现有代码风格）
- 提交前请确保 `node --check` 通过主要 JS 文件

感谢你的贡献！

# dsh-plugin-git-diff

DeepSeek Harness (DSH) Web 插件：只读查看工作区内所有 Git 仓库的未提交改动，按仓库分组，点文件在右侧栏看 diff。

Fork 自 [drypeek/dsh-git-multirepo](https://github.com/drypeek/dsh-git-multirepo)（MIT），只保留「工作区改动 + 文件 diff」这一项功能：去掉了提交历史/提交图、拉取、AI 提交工具与对话引用。

## 功能

- 扫描会话工作目录下最多 4 层的 Git 仓库（跳过隐藏目录、`node_modules` 等），列出未提交的冲突 / 暂存 / 未暂存 / 未跟踪文件。
- 支持 DSH 0.4 多目录工作区：工作区环境里配置的目录也会参与扫描。
- 点击文件在右侧栏打开只读 diff（统一 diff、增删行号与行数；未跟踪文件本地合成 diff）。
- 刷新按钮重新读取改动。不写仓库：不能暂存、提交、还原，也不联网。

## 环境要求

- DSH `>=0.3.0-rc.1 <0.5.0-0`
- Git >= 2.31，Node.js >= 20

## 安装

从 GitHub 安装：

```sh
dsh plugin --profile web add github:newCman1/dsh-plugin-git-diff
```

或从本地目录安装：

```sh
dsh plugin --profile web add /path/to/dsh-plugin-git-diff
```

安装后刷新页面，会话页签会出现 `Git Diff`。

## 开发

```sh
npm run check   # node --check index.js client.js
npm test        # node --test
```

## 来源与许可

基于 [drypeek/dsh-git-multirepo](https://github.com/drypeek/dsh-git-multirepo)（MIT License），见 `LICENSE`。

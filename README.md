# CodeAgent 项目与 VS Code 源码编译指南

本仓库聚合两部分内容：

1. **CodeAgent 插件**（`vscode-codeagent/`）：一款支持接入自主部署大模型的 VS Code 研发助手，纯 TypeScript + esbuild 实现，可打包为 `.vsix`。
2. **VS Code 源码编译与安装包制作说明**：从源码编译官方 VS Code 1.151.0 并生成 Windows 安装包（`.exe`）的完整流程与环境准备。

> 说明：VS Code 源码体量巨大（含 node_modules 可达数 GB），不纳入本仓库版本管理；请按本文步骤自行克隆与编译。

---

## 一、概述

- 目标产物：可安装的 VS Code Windows 安装包（`VSCodeSetup-x64-*.exe`）。
- 源码版本：`microsoft/vscode` main 分支（本次编译版本 1.151.0）。
- 包管理器：**pnpm**（新版 VS Code 已从 yarn 迁移到 pnpm）。
- 构建工具：Node.js + esbuild/gulp + TypeScript 编译 + Inno Setup 打包。

---

## 二、编译环境准备（Windows）

以下为在 **Windows 11** 上编译 VS Code 所需全部环境，请按顺序安装。

### 1. Git

下载并安装 Git for Windows：<https://git-scm.com/download/win>，用于克隆源码。

验证：

```
git --version
```

### 2. Node.js（严格匹配版本）

VS Code 对 Node 版本有强校验，版本要求见源码根目录 `.nvmrc`（本次为 **24.22.3**）。推荐使用 nvm-windows 管理：

1. 安装 nvm-windows：<https://github.com/coreybutler/nvm-windows/releases>
2. 安装并切换 Node：

```
nvm install 24.22.3
nvm use 24.22.3
node -v
```

> 注意：若安装到略低补丁版本（如 24.21.x），可在编译时通过环境变量 `VSCODE_SKIP_NODE_VERSION_CHECK=1` 跳过版本校验（同为 24.x 大版本，兼容性无影响）。

### 3. pnpm（通过 corepack 启用）

Node 自带 corepack，可自动按 `packageManager` 字段拉取指定 pnpm 版本：

```
corepack enable
corepack pnpm --version
```

若网络受限，可为 corepack 设置镜像：

```
set COREPACK_NPM_REGISTRY=https://registry.npmmirror.com
```

### 4. Python 3.11（编译原生模块 node-gyp 使用）

下载安装 **Python 3.11**（避免使用过新的 3.14/3.15，node-gyp 可能不兼容）：<https://www.python.org/downloads/>

验证：

```
python --version
```

如系统存在多个 Python，可通过环境变量指定给 node-gyp：

```
set npm_config_python=D:\Programs\Python311\python.exe
```

### 5. Visual Studio 2022 Build Tools（含 C++ 与 Windows SDK）★关键

VS Code 的原生模块（node-pty、@parcel/watcher、bufferutil 等）必须用 MSVC 编译，**必须**安装：

- **Visual Studio 2022 Build Tools**（或 VS 2022 社区版）
- 工作负载：**“使用 C++ 的桌面开发”（Desktop development with C++）**
- 必需组件：
  - MSVC v143 C++ 生成工具（x64/x86）
  - **Windows 11 SDK（10.0.26100.0）** —— 组件 ID：`Microsoft.VisualStudio.Component.Windows11SDK.26100`
  - C++ CMake 工具（可选，建议）

安装方式一（图形界面）：
1. 打开 **Visual Studio Installer** → 找到 *Build Tools 2022* → **修改**；
2. 勾选“使用 C++ 的桌面开发”，并在“单个组件”中确认勾选 **Windows 11 SDK (10.0.26100.0)**；
3. 点击“修改”等待安装完成。

安装方式二（命令行，管理员权限）：

```
"C:\Program Files (x86)\Microsoft Visual Studio\Installer\vs_installer.exe" modify ^
  --installPath "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools" ^
  --add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 ^
  --add Microsoft.VisualStudio.Component.Windows11SDK.26100
```

> 注意：Windows SDK 作为 VS 组件由系统固定安装到 `C:\Program Files (x86)\Windows Kits\10`，这是 MSBuild/node-gyp 查找 SDK 的固定约定路径，**无法改到其它盘符**。

### 6. Inno Setup 6（生成 .exe 安装包）

打包 `.exe` 安装包需要 Inno Setup：<https://jrsoftware.org/isdl.php>

安装后确认存在：

```
"C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
```

---

## 三、编译 VS Code 源码

### 1. 克隆源码

```
git clone --depth 1 --branch main https://github.com/microsoft/vscode.git
cd vscode
```

### 2. 安装依赖

```
corepack pnpm install
```

- 若在 Windows 且 Node 为略低补丁版本：先设置 `set VSCODE_SKIP_NODE_VERSION_CHECK=1`。
- 若网络慢，可为 pnpm 指定国内镜像：`--registry=https://registry.npmmirror.com`。
- 安装过程会触发原生模块编译（node-gyp），依赖前述 VS Build Tools + Windows SDK + Python。

### 3. 编译 TypeScript

```
corepack pnpm run compile
```

或仅编译客户端：

```
corepack pnpm run gulp compile
```

### 4. 打包生成 Windows 安装包

先生成最小化运行产物（含 electron、内置扩展）：

```
corepack pnpm run gulp vscode-win32-x64-min
```

再用 Inno Setup 生成 `.exe` 安装包：

```
corepack pnpm run gulp vscode-win32-x64-setup
```

产物位于源码根目录的 `.build/win32-x64/` 下（安装包形如 `VSCodeSetup-x64-1.151.0.exe`）。

> 如需免安装的压缩包版本，可执行 `corepack pnpm run gulp vscode-win32-x64-archive` 生成 zip。

### 5. 运行（开发调试）

```
.\scripts\code.bat
```

---

## 四、常见问题

### 1. 原生模块编译报错 `error MSB8036: 找不到 Windows SDK 版本 10.0.26100.0`

原因：系统缺少对应 Windows SDK，或 SDK 处于“注册表已注册、但安装文件缺失”的损坏状态（幽灵安装）。

解决：
1. 首选在 Visual Studio Installer 中安装/修复 **Windows 11 SDK (10.0.26100.0)**；
2. 若 VS Installer 判定“已安装”却无文件，可下载官方独立安装器并使用 **repair** 重装：

```
:: 下载官方 Windows SDK 独立安装器（26100.9457）
curl -L -o winsdksetup.exe https://go.microsoft.com/fwlink/?linkid=2382321
:: 以管理员身份运行修复
winsdksetup.exe /repair /quiet /norestart
```

修复完成后确认目录生成：

```
dir "C:\Program Files (x86)\Windows Kits\10\Include"
```

### 2. `preinstall` 报 Node 版本不匹配

设置 `set VSCODE_SKIP_NODE_VERSION_CHECK=1` 后重试；或安装与 `.nvmrc` 完全一致的 Node 版本。

### 3. 依赖下载缓慢

为 pnpm/corepack 配置镜像：

```
corepack pnpm install --registry=https://registry.npmmirror.com
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
```

---

## 五、CodeAgent 插件（vscode-codeagent）

### 功能

- 接入自主部署大模型（OpenAI 兼容：vLLM / Ollama / LM Studio / 私有网关）
- 对话面板（流式）、代码解释、单元测试生成、API Key 安全存储

### 开发与打包

```
cd vscode-codeagent
npm install
npm run compile      # esbuild 打包到 dist/extension.js
npm run package      # 生成 codeagent-0.1.0.vsix
```

### 安装

```
code --install-extension codeagent-0.1.0.vsix
```

安装后在命令面板执行 `CodeAgent: 打开对话`，并在设置中配置 `codeagent.baseUrl` 与 `codeagent.model`。

---

## 六、目录结构

```
CodeAgent/
├─ README.md                 # 本文件：项目与编译指南
├─ doc/                      # 需求文档（PRD 等）
├─ vscode-codeagent/         # CodeAgent 插件工程（源码 + .vsix）
│  ├─ src/
│  ├─ package.json
│  ├─ esbuild.js
│  └─ dist/
└─ （vscode-src/ 为按需克隆的 VS Code 源码，不纳入版本库）
```
---

## 七、本机实测编译记录（已验证通过）

本次已在本机完整走通编译打包流程并成功产出安装包：

- 编译结果：`vscode-win32-x64-min` 成功（`MIN_EXIT=0`），TypeScript 全量编译 0 错误；
- 安装包产物：`vscode-src/.build/win32-x64/system-setup/VSCodeSetup.exe`（约 286 MB）；
- 免安装运行目录：`VSCode-win32-x64/`（主程序 `Code - OSS.exe`）。

编译过程中遇到并解决的关键问题（复现时参考）：

1. **Windows SDK “幽灵安装”损坏**：注册表/MSI 显示 SDK 已安装，但 `C:\Program Files (x86)\Windows Kits\10` 文件缺失，导致 `error MSB8036: 找不到 Windows SDK 版本 10.0.26100.0`；VS Installer 与 winsdksetup 默认因“已安装”而跳过。
   解决：下载官方 SDK 独立安装器并执行修复：

   ```
   curl -L -o winsdksetup.exe https://go.microsoft.com/fwlink/?linkid=2382321
   winsdksetup.exe /repair /quiet /norestart
   ```

2. **`@vscode/deviceid` 编译报 `error MSB8040: 需要 Spectre 缓解库`**：本机未安装 Spectre 库组件。
   解决：编辑该包 `binding.gyp`，移除 `"msvc_configuration_attributes": { "SpectreMitigation": "Spectre" }` 后重新 `node-gyp rebuild`。

3. **`gulp-merge-json` 找不到（`ERR_MODULE_NOT_FOUND`）**：`build` 目录是独立的构建工具包（不在 `pnpm-workspace.yaml` 中）。
   解决：进入 `build/` 目录单独执行 `pnpm install`。

4. **打包报 `spawn signtool.exe ENOENT`**：签名工具不在 PATH。
   解决：将 `C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\x64` 加入 PATH。

5. **`rcedit` 处理 Linux `pty.node` 失败**：`patch` 任务的 `glob('**/*.node')` 误匹配了 node-pty 的 linux/darwin prebuilds（rcedit 只能处理 Windows PE）。
   解决：修改 `build/gulpfile.vscode.ts` 中该 glob 的 `ignore`，排除 `**/prebuilds/linux*/**`、`**/prebuilds/darwin*/**`、`**/prebuilds/alpine*/**`。

生成安装包命令：

```
corepack pnpm run gulp vscode-win32-x64-inno-updater
corepack pnpm run gulp vscode-win32-x64-system-setup
```

产物：`vscode-src/.build/win32-x64/system-setup/VSCodeSetup.exe`

---

# 关于作者

> 源码猿（master336）—— 一个把「踩过的坑」写成「别人脚下的路」的技术作者。

## 一句话介绍

**源码猿（master336）**，现就职于**某公司**，担任**高级技术架构师 / 产品售前专家**（腾讯云开发者社区认证）。长期深耕 Java 后端与分布式架构，近年将主要精力投向 **AI Agent、大模型私有化部署与工程化落地**，坚持用「能跑通、可复现、讲原理」的标准写每一篇文章。

## 身份与平台

| 平台 | 主页 | 身份 / 荣誉 |
| --- | --- | --- |
| CSDN 博客 | [master336.blog.csdn.net](https://master336.blog.csdn.net) | 人工智能领域**新星创作者**，原力等级 **298**，累计获赞 **461** 次、评论 **86** 条 |
| 腾讯云开发者社区 | [cloud.tencent.com/developer/user/1558800](https://cloud.tencent.com/developer/user/1558800) | 认证作者 · 某公司｜高级技术架构师、产品售前专家 |

## 技术视野

作者的写作版图横跨「从底层到应用、从传统工程到 AI 原生」的完整链路：

- **后端与架构**：Java、Spring / SpringBoot / SpringCloud、微服务架构、Maven
- **数据与存储**：MySQL、Redis、PostgreSQL、Greenplum、GaussDB、ETL 与大数据处理
- **运维与基础设施**：Linux、Nginx、操作系统、网络协议（TCP/UDP、HTTP/HTTPS、OSI 七层模型）、RabbitMQ
- **前端与客户端**：JavaScript、CSS、Vue.js、HTML、Android、微信小程序
- **AI 与智能化**：机器学习、NLP、图像处理、数据分析、AIGC
- **AI 工程化（近期主线）**：AI Agent 架构与多智能体协同、Ollama / ComfyUI 私有大模型部署、MCP 协议、Skill 资产化、大模型评测与上下文召回

## 写作风格

不同于「Hello World 式」的速食教程，作者的文章有三个鲜明特点：

1. **讲透原理** —— 不满足于告诉你「怎么做」，更在意解释「为什么这么做」；
2. **给出可落地的工程** —— 完整目录结构、核心代码、硬件选型、避坑清单，拿来就能改；
3. **有数据、有出处** —— 明确区分哪些是实测、哪些是预测、哪些不可横向比较，拒绝拍脑袋结论。

近期在腾讯云开发者社区连续产出《用 CodeArts 把一个自托管云相册真正做完》《Ollama 私有大模型部署与生态配置完全指南》《从零构建 AI Agent：一份写给工程师的深度开发指南》《一次讲透 HTTP 与 HTTPS》等长文，几乎保持日更节奏。

## 联系方式

- CSDN：[https://master336.blog.csdn.net](https://master336.blog.csdn.net)
- 腾讯云开发者社区：[https://cloud.tencent.com/developer/user/1558800](https://cloud.tencent.com/developer/user/1558800)

---

## ☕ 支持作者

看到这里，说明你已经陪我读到了文章的最后。

如果这些文字曾经帮你**少踩一个坑、少熬一个夜、少走一次弯路**，那它就是有价值的。写作这件事，靠的不只是兴趣，还有一台够用的机器、几个付费的实验环境、以及愿意花在查证与实测上的时间。

**你的每一份支持，都会变成下一篇文章里的一个真实实验、一次更深入的拆解。**

> 不用有压力 —— 一杯咖啡的钱，就足够让我开心很久。
> 当然，一个点赞、一条评论、一次转发，同样是最好的鼓励。

### 打赏渠道

<div align="center">

| 微信支付 | 支付宝 |
| :---: | :---: |
| ![微信支付二维码](images/wx.png) | ![支付宝二维码](images/zfb.jpg) |
| *推荐使用微信支付* | *支持信用卡 / 花呗付款* |

</div>

### 不打烊的支持方式

如果不方便打赏，下面这些同样珍贵：

- 👍 **点赞** —— 让更多人看到这篇内容
- ⭐ **收藏** —— 下次要用时能第一时间找到
- 💬 **评论** —— 你的问题常常是下一篇选题的起点
- 🔗 **转发** —— 把有用的东西分享给需要的朋友

感谢每一位读到这里的人。我们下篇文章见。

---

*Made with ❤️ by 源码猿（master336）*

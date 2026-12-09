# CodeAgent

CodeAgent 是一个运行于 VS Code 的 AI 研发助手扩展，核心支持**接入自主部署 / 私有化大模型**（OpenAI 兼容接口，如 vLLM、Ollama、LM Studio、私有网关等），帮助你完成对话问答、代码解释、单元测试生成等研发工作。

## 功能特性

- **自主部署大模型接入**：任意 OpenAI 兼容服务，数据不出域。
- **对话面板**：侧边打开对话，支持流式输出、多轮上下文、停止/新对话。
- **代码解释**：选中代码，右键或命令解释其功能与潜在问题。
- **单元测试生成**：选中代码，自动生成单元测试。
- **安全存储密钥**：API Key 存入 VS Code 系统安全存储（SecretStorage）。

## 快速开始

1. 安装扩展（.vsix）。
2. 打开命令面板（Ctrl+Shift+P）→ `CodeAgent: 打开对话`。
3. 在设置中配置：
   - `codeagent.baseUrl`：大模型服务地址，例如 `http://localhost:8000/v1`（以 OpenAI 兼容的 `/v1` 结尾）。
   - `codeagent.model`：模型名称，例如 `qwen2.5-coder-32b-instruct`。
4. 如需鉴权，执行命令 `CodeAgent: 设置 API Key`。
5. 在对话面板输入问题即可。

## 配置项

| 配置 | 说明 | 默认值 |
| --- | --- | --- |
| `codeagent.baseUrl` | 模型服务 Base URL（OpenAI 兼容） | `http://localhost:8000/v1` |
| `codeagent.model` | 模型名称 | 空 |
| `codeagent.temperature` | 采样温度 | `0.2` |
| `codeagent.systemPrompt` | 系统提示词 | 内置 |
| `codeagent.apiKey` | API Key（可选，建议用安全存储命令） | 空 |

## 开发与打包

```bash
npm install
npm run compile      # esbuild 打包到 dist/extension.js
npm run typecheck    # 类型检查（可选）
npm run package      # 生成 .vsix
```

## 说明

本扩展为纯 TypeScript 实现，打包后不依赖任何原生 C++ 模块，可在任意平台的官方 VS Code 中安装使用。
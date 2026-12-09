import * as vscode from 'vscode';

export interface CodeAgentConfig {
  baseUrl: string;
  model: string;
  temperature: number;
  systemPrompt: string;
}

const SECRET_KEY = 'codeagent.apiKey';

export function getConfig(): CodeAgentConfig {
  const c = vscode.workspace.getConfiguration('codeagent');
  return {
    baseUrl: c.get<string>('baseUrl', 'http://localhost:8000/v1'),
    model: c.get<string>('model', ''),
    temperature: c.get<number>('temperature', 0.2),
    systemPrompt:
      c.get<string>('systemPrompt', '') ||
      '你是 CodeAgent，一名严谨、专业的软件研发助手。请用简体中文回答，代码需完整、可运行。'
  };
}

export async function getApiKey(context: vscode.ExtensionContext): Promise<string> {
  const secret = await context.secrets.get(SECRET_KEY);
  if (secret && secret.length > 0) {
    return secret;
  }
  return vscode.workspace.getConfiguration('codeagent').get<string>('apiKey', '') || '';
}

export async function setApiKey(context: vscode.ExtensionContext): Promise<void> {
  const value = await vscode.window.showInputBox({
    prompt: '输入大模型服务 API Key（留空并回车表示清除/无需鉴权）',
    password: true,
    ignoreFocusOut: true
  });
  if (value === undefined) {
    return;
  }
  if (value === '') {
    await context.secrets.delete(SECRET_KEY);
    vscode.window.showInformationMessage('已清除 CodeAgent API Key');
    return;
  }
  await context.secrets.store(SECRET_KEY, value);
  vscode.window.showInformationMessage('CodeAgent API Key 已保存到安全存储');
}
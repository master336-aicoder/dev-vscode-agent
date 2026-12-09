import * as vscode from 'vscode';
import { ChatPanel } from './chatPanel';
import { getConfig, getApiKey, setApiKey } from './config';
import { streamChat } from './modelClient';
import { explainPrompt, testsPrompt } from './prompts';

function stripFences(text: string): string {
  // 去除外层代码围栏，便于写入文档
  const m = text.match(/^\s*```[a-zA-Z0-9_+-]*\n([\s\S]*?)\n```\s*$/);
  return m ? m[1] : text;
}

async function runOnSelection(
  context: vscode.ExtensionContext,
  kind: 'explain' | 'tests'
): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('请先打开一个编辑器并选中代码');
    return;
  }
  const document = editor.document;
  const selection = editor.selection;
  const code = selection.isEmpty ? document.getText() : document.getText(selection);
  if (!code.trim()) {
    vscode.window.showWarningMessage('请先选中要处理的代码');
    return;
  }

  const lang = document.languageId;
  const cfg = getConfig();
  const apiKey = await getApiKey(context);
  const userPrompt = kind === 'explain' ? explainPrompt(code, lang) : testsPrompt(code, lang);
  const title = kind === 'explain' ? 'CodeAgent 正在解释代码…' : 'CodeAgent 正在生成单元测试…';

  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title, cancellable: true },
    async (_progress, token) => {
      const abort = new AbortController();
      token.onCancellationRequested(() => abort.abort());
      try {
        const result = await streamChat({
          baseUrl: cfg.baseUrl,
          apiKey,
          model: cfg.model,
          temperature: cfg.temperature,
          messages: [
            { role: 'system', content: cfg.systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          signal: abort.signal,
          onToken: () => undefined
        });
        const content = kind === 'tests' ? stripFences(result) : result;
        const doc = await vscode.workspace.openTextDocument({
          content,
          language: kind === 'tests' ? lang : 'markdown'
        });
        await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preview: true });
      } catch (e: any) {
        if (e?.name === 'AbortError') {
          vscode.window.showInformationMessage('已取消');
        } else {
          vscode.window.showErrorMessage('CodeAgent 调用失败：' + (e?.message || e));
        }
      }
    }
  );
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('codeagent.openChat', () => {
      ChatPanel.createOrShow(context);
    }),
    vscode.commands.registerCommand('codeagent.setApiKey', () => setApiKey(context)),
    vscode.commands.registerCommand('codeagent.explainSelection', () => runOnSelection(context, 'explain')),
    vscode.commands.registerCommand('codeagent.generateTests', () => runOnSelection(context, 'tests'))
  );
}

export function deactivate(): void {
  // no-op
}
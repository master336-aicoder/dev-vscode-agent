import * as vscode from 'vscode';
import { streamChat } from './modelClient';
import { getConfig, getApiKey } from './config';
import { ChatMessage } from './types';

export class ChatPanel {
  public static current: ChatPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private disposables: vscode.Disposable[] = [];
  private history: ChatMessage[] = [];
  private abort?: AbortController;

  public static createOrShow(context: vscode.ExtensionContext): ChatPanel {
    if (ChatPanel.current) {
      ChatPanel.current.panel.reveal(vscode.ViewColumn.Beside);
      return ChatPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      'codeagent.chat',
      'CodeAgent 对话',
      vscode.ViewColumn.Beside,
      { enableScripts: true, retainContextWhenHidden: true }
    );
    ChatPanel.current = new ChatPanel(panel, context);
    return ChatPanel.current;
  }

  private constructor(panel: vscode.WebviewPanel, private readonly context: vscode.ExtensionContext) {
    this.panel = panel;
    const cfg = getConfig();
    this.history = [{ role: 'system', content: cfg.systemPrompt }];
    this.panel.webview.html = this.getHtml();

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      async (msg: any) => {
        if (msg?.type === 'send') {
          await this.handleSend(String(msg.text || ''));
        } else if (msg?.type === 'stop') {
          this.abort?.abort();
        } else if (msg?.type === 'setApiKey') {
          await vscode.commands.executeCommand('codeagent.setApiKey');
        } else if (msg?.type === 'newChat') {
          const c = getConfig();
          this.history = [{ role: 'system', content: c.systemPrompt }];
          this.panel.webview.postMessage({ type: 'cleared' });
        }
      },
      null,
      this.disposables
    );
  }

  private async handleSend(text: string): Promise<void> {
    const content = text.trim();
    if (!content) {
      return;
    }
    const cfg = getConfig();
    const apiKey = await getApiKey(this.context);
    this.history.push({ role: 'user', content });

    this.abort = new AbortController();
    this.panel.webview.postMessage({ type: 'start' });

    try {
      let acc = '';
      const full = await streamChat({
        baseUrl: cfg.baseUrl,
        apiKey,
        model: cfg.model,
        temperature: cfg.temperature,
        messages: this.history,
        signal: this.abort.signal,
        onToken: (t) => {
          acc += t;
          this.panel.webview.postMessage({ type: 'token', text: t });
        }
      });
      this.history.push({ role: 'assistant', content: full || acc });
      this.panel.webview.postMessage({ type: 'done' });
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        this.panel.webview.postMessage({ type: 'done' });
      } else {
        this.panel.webview.postMessage({ type: 'error', text: String(e?.message || e) });
      }
    }
  }

  private dispose(): void {
    ChatPanel.current = undefined;
    this.abort?.abort();
    this.panel.dispose();
    while (this.disposables.length) {
      this.disposables.pop()?.dispose();
    }
  }

  private getHtml(): string {
    return /* html */ `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  :root { --bg: var(--vscode-editor-background); --fg: var(--vscode-editor-foreground); }
  body { margin: 0; padding: 0; background: var(--bg); color: var(--fg); font-family: var(--vscode-font-family); font-size: 13px; }
  .app { display: flex; flex-direction: column; height: 100vh; }
  .topbar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--vscode-panel-border); }
  .title { font-weight: 600; }
  .spacer { flex: 1; }
  button { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; border-radius: 4px; padding: 4px 10px; cursor: pointer; }
  button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  button:disabled { opacity: .5; cursor: default; }
  .messages { flex: 1; overflow-y: auto; padding: 12px 14px; }
  .msg { margin-bottom: 14px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
  .msg .role { font-size: 11px; opacity: .7; margin-bottom: 3px; }
  .msg.user .body { color: var(--vscode-textLink-foreground); }
  .msg.assistant .body { }
  .msg.error .body { color: var(--vscode-errorForeground); }
  pre { background: var(--vscode-textCodeBlock-background); padding: 8px 10px; border-radius: 4px; overflow-x: auto; white-space: pre-wrap; }
  .composer { border-top: 1px solid var(--vscode-panel-border); padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
  textarea { width: 100%; box-sizing: border-box; resize: none; min-height: 64px; max-height: 220px; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, #444); border-radius: 4px; padding: 8px; font-family: inherit; font-size: 13px; }
  .actions { display: flex; gap: 8px; justify-content: flex-end; }
  .hint { font-size: 11px; opacity: .6; }
</style>
</head>
<body>
  <div class="app">
    <div class="topbar">
      <span class="title">CodeAgent</span>
      <span class="spacer"></span>
      <button class="secondary" id="btnKey">设置 API Key</button>
      <button class="secondary" id="btnNew">新对话</button>
    </div>
    <div class="messages" id="messages">
      <div class="msg assistant"><div class="role">CodeAgent</div><div class="body">你好，我是 CodeAgent。已支持接入自主部署的大模型服务。请先在设置中配置 codeagent.baseUrl 与 codeagent.model，然后开始提问。</div></div>
    </div>
    <div class="composer">
      <textarea id="input" placeholder="输入问题，Ctrl+Enter 发送"></textarea>
      <div class="actions">
        <span class="hint">Ctrl+Enter 发送</span>
        <span class="spacer"></span>
        <button id="btnStop" class="secondary" disabled>停止</button>
        <button id="btnSend">发送</button>
      </div>
    </div>
  </div>
  <script>
    const vscode = acquireVsCodeApi();
    const messagesEl = document.getElementById('messages');
    const inputEl = document.getElementById('input');
    const btnSend = document.getElementById('btnSend');
    const btnStop = document.getElementById('btnStop');
    const btnKey = document.getElementById('btnKey');
    const btnNew = document.getElementById('btnNew');
    let current = null;

    function addMessage(role, text) {
      const wrap = document.createElement('div');
      wrap.className = 'msg ' + role;
      const r = document.createElement('div');
      r.className = 'role';
      r.textContent = role === 'user' ? '你' : (role === 'error' ? '错误' : 'CodeAgent');
      const b = document.createElement('div');
      b.className = 'body';
      b.textContent = text || '';
      wrap.appendChild(r);
      wrap.appendChild(b);
      messagesEl.appendChild(wrap);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return b;
    }

    function send() {
      const text = inputEl.value.trim();
      if (!text) return;
      addMessage('user', text);
      inputEl.value = '';
      vscode.postMessage({ type: 'send', text });
    }

    btnSend.addEventListener('click', send);
    btnKey.addEventListener('click', () => vscode.postMessage({ type: 'setApiKey' }));
    btnNew.addEventListener('click', () => { messagesEl.innerHTML = ''; vscode.postMessage({ type: 'newChat' }); });
    btnStop.addEventListener('click', () => vscode.postMessage({ type: 'stop' }));
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg.type === 'start') {
        current = addMessage('assistant', '');
        btnSend.disabled = true; btnStop.disabled = false;
      } else if (msg.type === 'token') {
        if (current) { current.textContent += msg.text; messagesEl.scrollTop = messagesEl.scrollHeight; }
      } else if (msg.type === 'done') {
        current = null; btnSend.disabled = false; btnStop.disabled = true;
      } else if (msg.type === 'error') {
        addMessage('error', msg.text || '未知错误');
        current = null; btnSend.disabled = false; btnStop.disabled = true;
      } else if (msg.type === 'cleared') {
        addMessage('assistant', '已开始新对话。');
      }
    });
  </script>
</body>
</html>`;
  }
}
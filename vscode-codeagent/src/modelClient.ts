import { ChatMessage } from './types';

declare const fetch: (input: any, init?: any) => Promise<any>;

export interface StreamOptions {
  baseUrl: string;
  apiKey?: string;
  model: string;
  temperature?: number;
  messages: ChatMessage[];
  signal?: AbortSignal;
  onToken: (token: string) => void;
}

function joinUrl(base: string, path: string): string {
  return base.replace(/\/+$/, '') + path;
}

export async function streamChat(opts: StreamOptions): Promise<string> {
  const { baseUrl, apiKey, model, temperature, messages, signal, onToken } = opts;

  if (!model) {
    throw new Error('未配置模型名称，请在设置中填写 codeagent.model');
  }
  if (!baseUrl) {
    throw new Error('未配置服务地址，请在设置中填写 codeagent.baseUrl');
  }

  const url = joinUrl(baseUrl, '/chat/completions');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream'
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model,
      temperature: temperature ?? 0.2,
      stream: true,
      messages
    })
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => '');
    throw new Error(`请求失败 (${response.status})：${detail.slice(0, 500)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      newlineIndex = buffer.indexOf('\n');

      if (!line || !line.startsWith('data:')) {
        continue;
      }
      const data = line.slice(5).trim();
      if (data === '[DONE]') {
        return full;
      }
      try {
        const json = JSON.parse(data);
        const choice = json?.choices?.[0];
        const delta = choice?.delta?.content ?? choice?.message?.content ?? '';
        if (delta) {
          full += delta;
          onToken(delta);
        }
      } catch {
        // 忽略不完整片段
      }
    }
  }

  return full;
}
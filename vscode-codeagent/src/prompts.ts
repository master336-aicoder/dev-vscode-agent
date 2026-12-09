export function explainPrompt(code: string, lang: string): string {
  const fence = '```';
  return (
    '请解释以下' +
    lang +
    '代码的功能、关键逻辑、潜在问题与改进建议，用简体中文，条理清晰：\n\n' +
    fence +
    lang +
    '\n' +
    code +
    '\n' +
    fence
  );
}

export function testsPrompt(code: string, lang: string): string {
  const fence = '```';
  return (
    '请为以下' +
    lang +
    '代码编写完整的单元测试，选择合适的测试框架，覆盖主要分支与边界，并说明如何运行：\n\n' +
    fence +
    lang +
    '\n' +
    code +
    '\n' +
    fence
  );
}
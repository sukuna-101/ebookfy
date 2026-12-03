import type { ByokAiConfig } from '../types/ebookfy';

export type AiBookAction =
  | 'ask'
  | 'summary_progress'
  | 'explain_selection'
  | 'quiz'
  | 'translate_pt';

export interface AiQueryInput {
  action: AiBookAction;
  workTitle: string;
  chapterTitle: string;
  contextExcerpt: string;
  userPrompt?: string;
}

/**
 * R17: Strictly Opt-In BYOK AI Client.
 * Never executes any network call unless config.enabled === true AND user manually triggers an action.
 */
export async function runOptInByokAi(
  config: ByokAiConfig,
  input: AiQueryInput
): Promise<string> {
  if (!config.enabled) {
    throw new Error('IA Privada (BYOK) está desativada. Ative-a manualmente em Configurações.');
  }
  if (config.provider !== 'ollama' && !config.apiKey.trim()) {
    throw new Error('Chave API ausente para o provedor selecionado.');
  }

  let taskPrompt = '';
  if (input.action === 'summary_progress') {
    taskPrompt = `Resuma apenas os acontecimentos presentes neste trecho do capítulo "${input.chapterTitle}" sem dar spoilers além dele:\n\n${input.contextExcerpt}`;
  } else if (input.action === 'explain_selection') {
    taskPrompt = `Explique de forma clara, concisa e em português o significado/subtexto deste trecho de "${input.workTitle}" (${input.chapterTitle}):\n\n"${input.contextExcerpt}"`;
  } else if (input.action === 'quiz') {
    taskPrompt = `Crie 3 perguntas curtas de revisão com respostas ocultas sobre o trecho lido até aqui em "${input.chapterTitle}":\n\n${input.contextExcerpt}`;
  } else if (input.action === 'translate_pt') {
    taskPrompt = `Traduza naturalmente para o português brasileiro o seguinte trecho literário:\n\n"${input.contextExcerpt}"`;
  } else {
    taskPrompt = `Considerando apenas este contexto de "${input.workTitle}" (${input.chapterTitle}):\n\n${input.contextExcerpt}\n\nPergunta do leitor: ${input.userPrompt || ''}`;
  }

  const systemPrompt =
    'Você é um assistente de leitura literária direto e respeitoso. Responda em português do Brasil sem inventar fatos fora do contexto fornecido.';

  if (config.provider === 'anthropic') {
    const url = config.endpoint.trim() || 'https://api.anthropic.com/v1/messages';
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model || 'claude-3-5-haiku-latest',
        max_tokens: 700,
        system: systemPrompt,
        messages: [{ role: 'user', content: taskPrompt }],
      }),
    });
    if (!res.ok) throw new Error(`Erro HTTP ${res.status} do provedor Anthropic.`);
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    return data.content?.[0]?.text?.trim() || 'Sem resposta.';
  }

  if (config.provider === 'gemini') {
    const model = encodeURIComponent(config.model || 'gemini-2.0-flash');
    const base =
      config.endpoint.trim() ||
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const url = `${base}${base.includes('?') ? '&' : '?'}key=${encodeURIComponent(config.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${taskPrompt}` }] }],
      }),
    });
    if (!res.ok) throw new Error(`Erro HTTP ${res.status} do provedor Gemini.`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Sem resposta.';
  }

  if (config.provider === 'ollama') {
    const url = config.endpoint.trim() || 'http://localhost:11434/api/chat';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model || 'llama3.1',
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: taskPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Erro HTTP ${res.status} do servidor Ollama local.`);
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content?.trim() || 'Sem resposta.';
  }

  // OpenAI or OpenAI-compatible
  const url = config.endpoint.trim() || 'https://api.openai.com/v1/chat/completions';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: taskPrompt },
      ],
      max_tokens: 700,
    }),
  });
  if (!res.ok) throw new Error(`Erro HTTP ${res.status} do provedor OpenAI-compatível.`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || 'Sem resposta.';
}

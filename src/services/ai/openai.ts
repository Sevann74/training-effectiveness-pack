// Thin OpenAI wrapper for chat (with tool calling) and image generation.
// Calls go directly from the browser using the user-supplied API key.
// IMPORTANT: API key lives only in localStorage on the user's machine.

import { saveAsset } from '@/storage/db';

const CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const IMAGE_URL = 'https://api.openai.com/v1/images/generations';

export interface ChatToolCall {
  id: string;
  name: string;
  arguments: string; // raw JSON string from OpenAI
}

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
  name?: string;
}

export interface ChatResponse {
  content: string | null;
  toolCalls: ChatToolCall[];
  finishReason: string;
  raw: any;
}

export async function chatCompletion(opts: {
  apiKey: string;
  model: string;
  messages: ChatTurn[];
  tools?: unknown[];
  toolChoice?: 'auto' | 'none' | 'required';
  temperature?: number;
}): Promise<ChatResponse> {
  if (!opts.apiKey) throw new Error('OpenAI API key is missing. Add it in AI settings.');

  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.3,
  };
  if (opts.tools && opts.tools.length) {
    body.tools = opts.tools;
    body.tool_choice = opts.toolChoice ?? 'auto';
  }

  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI chat error ${res.status}: ${errText}`);
  }

  const json = await res.json();
  const choice = json.choices?.[0];
  const msg = choice?.message;
  const toolCalls: ChatToolCall[] = (msg?.tool_calls || []).map((tc: any) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: tc.function.arguments,
  }));

  return {
    content: msg?.content ?? null,
    toolCalls,
    finishReason: choice?.finish_reason ?? 'stop',
    raw: json,
  };
}

// ============================================================
// DALL-E 3 image generation
// Returns an asset id (already saved to IndexedDB).
// ============================================================
export async function generateImage(opts: {
  apiKey: string;
  model: string; // 'gpt-image-1' or 'dall-e-3'
  prompt: string;
  size: '1024x1024' | '1792x1024' | '1024x1792';
  quality: 'standard' | 'hd';
  projectId: string;
  altText: string;
}): Promise<{ assetId: string }> {
  if (!opts.apiKey) throw new Error('OpenAI API key is missing.');

  const isGptImage = opts.model === 'gpt-image-1';

  // Build per-model request body. The two models accept different size/quality enums.
  const body: Record<string, unknown> = {
    model: opts.model,
    prompt: opts.prompt,
    n: 1,
  };

  if (isGptImage) {
    // gpt-image-1: sizes are 1024x1024 | 1536x1024 | 1024x1536 | auto; quality low|medium|high|auto
    const sizeMap: Record<string, string> = {
      '1024x1024': '1024x1024',
      '1792x1024': '1536x1024',
      '1024x1792': '1024x1536',
    };
    body.size = sizeMap[opts.size] || '1536x1024';
    body.quality = opts.quality === 'hd' ? 'high' : 'medium';
    // gpt-image-1 always returns b64_json; response_format is not accepted.
  } else {
    // dall-e-3: sizes 1024x1024 | 1792x1024 | 1024x1792; quality standard|hd; returns URL by default
    body.size = opts.size;
    body.quality = opts.quality;
  }

  const res = await fetch(IMAGE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI image error ${res.status}: ${errText}`);
  }

  const json = await res.json();
  const datum = json.data?.[0];
  if (!datum) throw new Error('No image returned by API');

  // Both response shapes are supported: b64_json (gpt-image-1) and url (dall-e-3).
  let blob: Blob;
  if (datum.b64_json) {
    const binary = atob(datum.b64_json as string);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    blob = new Blob([bytes], { type: 'image/png' });
  } else if (datum.url) {
    const imgRes = await fetch(datum.url as string);
    if (!imgRes.ok) throw new Error(`Failed to fetch generated image from ${datum.url}`);
    blob = await imgRes.blob();
  } else {
    throw new Error('Image response contained no image data');
  }

  const safeName = (opts.altText || 'ai-image').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40);
  const file = new File([blob], `ai-${safeName}-${Date.now()}.png`, { type: 'image/png' });
  const assetId = await saveAsset(file, opts.projectId);
  return { assetId };
}

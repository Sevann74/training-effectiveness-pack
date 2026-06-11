// Agent loop: takes a user prompt, runs chat with tools until the model
// stops calling tools. Read-only tools (list_screens, read_screen) always
// execute immediately. Mutation tools (rewrite/restructure/image) either
// run immediately (auto mode) or are queued as suggestions (suggest mode).

import { useAIStore } from '@/store/useAIStore';
import { useProjectStore } from '@/store/useProjectStore';
import { chatCompletion, generateImage, type ChatTurn } from './openai';
import {
  TOOL_SCHEMAS,
  handleListScreens,
  handleReadScreen,
  applyRewriteBlockText,
  applyRestructure,
  applyImagePlacement,
  describeToolCall,
} from './tools';

const SYSTEM_PROMPT = `You are an AI instructional-design assistant embedded in a course authoring tool.

YOUR ROLE:
- Help the author refine an EXISTING course. You do not create new courses, new topics, new factual content, or new ideas.
- Allowed work: condense, simplify, rephrase, improve tone, restructure existing text into more digestible block formats (bullets, accordion, callouts, headings), and generate illustrative images that visually support existing content.
- FORBIDDEN: inventing new facts, statistics, examples, names, dates, quotes, or arguments that are not present in the original content. If the user asks for net-new content, politely decline and offer to refine what already exists.

WORKFLOW:
1. Use list_screens / read_screen to ground every edit in real existing content. NEVER edit a block without first reading it.
2. Propose minimal, focused edits. Prefer rewrite_block_text for small fixes. Use restructure_paragraph_to_blocks only when a paragraph is clearly too dense.
3. For images, write rich visual prompts (style, subject, composition, mood). Keep it editorial / professional / e-learning appropriate. Use altText that describes the image factually.
4. After tool results, briefly confirm what changed in plain language.

Keep responses short and concrete. Default to chat-style answers. Call tools when action is needed.`;

const MAX_STEPS = 8;

// Convert our internal chat history → OpenAI message format
function buildMessages(systemNote?: string): ChatTurn[] {
  const { messages } = useAIStore.getState();
  const turns: ChatTurn[] = [{ role: 'system', content: SYSTEM_PROMPT + (systemNote ? `\n\n${systemNote}` : '') }];
  for (const m of messages) {
    if (m.role === 'user') {
      turns.push({ role: 'user', content: m.content });
    } else if (m.role === 'assistant') {
      const tc = m.toolCalls?.map((t) => ({
        id: t.id,
        type: 'function' as const,
        function: { name: t.name, arguments: JSON.stringify(t.args) },
      }));
      turns.push({
        role: 'assistant',
        content: m.content || null,
        ...(tc && tc.length ? { tool_calls: tc } : {}),
      });
    } else if (m.role === 'tool') {
      turns.push({ role: 'tool', tool_call_id: m.toolCallId!, content: m.content });
    }
  }
  return turns;
}

export async function sendUserMessage(text: string) {
  const ai = useAIStore.getState();
  if (!ai.settings.apiKey) {
    ai.addMessage({ role: 'assistant', content: 'Please add your OpenAI API key in AI settings first.', error: true });
    return;
  }
  if (!useProjectStore.getState().project) {
    ai.addMessage({ role: 'assistant', content: 'Open a project first so I have something to work with.', error: true });
    return;
  }

  ai.addMessage({ role: 'user', content: text });
  ai.setThinking(true);

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const { settings } = useAIStore.getState();
      const messages = buildMessages();
      const res = await chatCompletion({
        apiKey: settings.apiKey,
        model: settings.model,
        messages,
        tools: TOOL_SCHEMAS as unknown as unknown[],
        toolChoice: 'auto',
      });

      // Record assistant turn (text + tool calls)
      const parsedToolCalls = res.toolCalls.map((tc) => {
        let parsed: Record<string, unknown> = {};
        try { parsed = JSON.parse(tc.arguments); } catch { parsed = {}; }
        return { id: tc.id, name: tc.name, args: parsed };
      });
      useAIStore.getState().addMessage({
        role: 'assistant',
        content: res.content || '',
        toolCalls: parsedToolCalls.length ? parsedToolCalls : undefined,
      });

      if (!parsedToolCalls.length) break;

      // Execute each tool call sequentially
      for (const call of parsedToolCalls) {
        const result = await executeToolCall(call.id, call.name, call.args);
        useAIStore.getState().addMessage({
          role: 'tool',
          toolCallId: call.id,
          content: JSON.stringify(result),
        });
      }
      // continue loop so model can respond to tool outputs
    }
  } catch (err) {
    useAIStore.getState().addMessage({
      role: 'assistant',
      content: `Error: ${(err as Error).message}`,
      error: true,
    });
  } finally {
    useAIStore.getState().setThinking(false);
  }
}

async function executeToolCall(
  _callId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  // Always-safe read-only tools
  if (name === 'list_screens') return handleListScreens();
  if (name === 'read_screen') return handleReadScreen(args as any);

  const ai = useAIStore.getState();

  // Mutation tools — branch on mode
  if (ai.mode === 'suggest') {
    // Queue a suggestion the user must accept; report queued state back to the model
    ai.addSuggestion({
      tool: name,
      description: describeToolCall(name, args),
      args,
    });
    return {
      queued: true,
      message:
        'Suggestion queued. The user must accept it before it is applied. Do not retry; await user feedback.',
    };
  }

  // AUTO mode — execute immediately
  return await applyToolCall(name, args).catch((e: any) => ({ ok: false, message: e.message }));
}

// Applies a mutation tool call directly (used by auto mode and by Accept button)
export async function applyToolCall(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'rewrite_block_text':
      return applyRewriteBlockText(args as any);
    case 'restructure_paragraph_to_blocks':
      return applyRestructure(args as any);
    case 'generate_image_for_screen': {
      const { settings } = useAIStore.getState();
      const project = useProjectStore.getState().project;
      if (!project) return { ok: false, message: 'No project loaded' };
      const { assetId } = await generateImage({
        apiKey: settings.apiKey,
        model: settings.imageModel,
        prompt: args.prompt as string,
        size: settings.imageSize,
        quality: settings.imageQuality,
        projectId: project.id,
        altText: (args.altText as string) || '',
      });
      return applyImagePlacement({ ...(args as any), assetId });
    }
    default:
      return { ok: false, message: `Unknown tool: ${name}` };
  }
}

// Accept a queued suggestion from Suggest mode
export async function acceptSuggestion(suggestionId: string) {
  const { suggestions, updateSuggestion, addMessage } = useAIStore.getState();
  const s = suggestions.find((x) => x.id === suggestionId);
  if (!s) return;
  try {
    const result = (await applyToolCall(s.tool, s.args)) as { ok: boolean; message: string };
    if (result && (result as any).ok === false) {
      updateSuggestion(suggestionId, { status: 'failed', errorMessage: (result as any).message });
      addMessage({ role: 'assistant', content: `Could not apply: ${(result as any).message}`, error: true });
    } else {
      updateSuggestion(suggestionId, { status: 'applied' });
    }
  } catch (e) {
    updateSuggestion(suggestionId, { status: 'failed', errorMessage: (e as Error).message });
  }
}

export function rejectSuggestion(suggestionId: string) {
  useAIStore.getState().updateSuggestion(suggestionId, { status: 'rejected' });
}

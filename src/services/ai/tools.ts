// AI tools the model can call. All operate on existing course content
// (no generative new ideas). Image generation produces visual assets only.

import { v4 as uuid } from 'uuid';
import { useProjectStore } from '@/store/useProjectStore';
import type { Block } from '@/models/types';

export type ToolName =
  | 'list_screens'
  | 'read_screen'
  | 'rewrite_block_text'
  | 'restructure_paragraph_to_blocks'
  | 'replace_screen_blocks'
  | 'generate_image_for_screen';

// OpenAI tool schemas (function-calling).
export const TOOL_SCHEMAS = [
  {
    type: 'function',
    function: {
      name: 'list_screens',
      description: 'List all screens in the course with id, title, type, and a short summary of the blocks on each.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_screen',
      description: 'Get the full content of a single screen including all blocks and their text. Use this before proposing edits so you operate on real content.',
      parameters: {
        type: 'object',
        properties: {
          screenId: { type: 'string', description: 'The id of the screen to read.' },
        },
        required: ['screenId'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'rewrite_block_text',
      description:
        "Light instructional-design rewrite of an existing text block. Allowed operations: condense, simplify, clarify, fix tone. The new text MUST preserve the original meaning — DO NOT add new facts, examples, statistics, or ideas not present in the original. Works on heading, paragraph, bulletList, numberedList, callout, warning, note blocks.",
      parameters: {
        type: 'object',
        properties: {
          screenId: { type: 'string' },
          blockId: { type: 'string' },
          newText: {
            type: 'string',
            description: 'New text. For lists, separate items with newlines.',
          },
          rationale: { type: 'string', description: 'One sentence explanation of what you changed and why.' },
        },
        required: ['screenId', 'blockId', 'newText', 'rationale'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'restructure_paragraph_to_blocks',
      description:
        'Convert a single long paragraph block into a more digestible set of blocks (e.g. heading + bulletList, or accordion sections, or callouts) using ONLY the information already present in the paragraph. Do not invent new content.',
      parameters: {
        type: 'object',
        properties: {
          screenId: { type: 'string' },
          blockId: { type: 'string', description: 'The paragraph block to replace.' },
          newBlocks: {
            type: 'array',
            description: 'Ordered list of new blocks to replace the paragraph with.',
            items: {
              type: 'object',
              properties: {
                type: {
                  type: 'string',
                  enum: ['heading', 'paragraph', 'bulletList', 'numberedList', 'callout', 'note', 'accordion'],
                },
                text: { type: 'string', description: 'For heading/paragraph/callout/note.' },
                level: { type: 'integer', enum: [1, 2, 3], description: 'For heading.' },
                variant: {
                  type: 'string',
                  enum: ['info', 'warning', 'note', 'tip', 'important'],
                  description: 'For callout/note.',
                },
                title: { type: 'string', description: 'For callout/note.' },
                items: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'For bulletList/numberedList — array of strings.',
                },
                accordionItems: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      content: { type: 'string' },
                    },
                    required: ['title', 'content'],
                    additionalProperties: false,
                  },
                  description: 'For accordion.',
                },
              },
              required: ['type'],
              additionalProperties: false,
            },
          },
          rationale: { type: 'string' },
        },
        required: ['screenId', 'blockId', 'newBlocks', 'rationale'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_image_for_screen',
      description:
        'Generate an illustrative image for a screen using DALL-E 3 and insert it. Use a descriptive visual prompt based on the screen content. Prefer professional, editorial illustration / photography style consistent with corporate e-learning. The image is PURELY VISUAL — do not use it to invent factual claims.',
      parameters: {
        type: 'object',
        properties: {
          screenId: { type: 'string' },
          prompt: { type: 'string', description: 'Detailed visual prompt for DALL-E 3.' },
          placement: {
            type: 'string',
            enum: ['background', 'block'],
            description: 'background = set as screen background image. block = insert as an image block.',
          },
          altText: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['screenId', 'prompt', 'placement', 'altText', 'rationale'],
        additionalProperties: false,
      },
    },
  },
] as const;

// ============================================================
// Read-only tool handlers (always safe — no project mutation)
// ============================================================

export function handleListScreens(): unknown {
  const project = useProjectStore.getState().project;
  if (!project) return { error: 'No project loaded' };
  return {
    courseTitle: project.title,
    screens: project.screens.map((s) => ({
      id: s.id,
      title: s.title,
      type: s.type,
      blockCount: s.blocks.length,
      blockTypes: s.blocks.map((b) => b.type),
    })),
  };
}

export function handleReadScreen(args: { screenId: string }): unknown {
  const project = useProjectStore.getState().project;
  if (!project) return { error: 'No project loaded' };
  const screen = project.screens.find((s) => s.id === args.screenId);
  if (!screen) return { error: `Screen ${args.screenId} not found` };
  return {
    id: screen.id,
    title: screen.title,
    type: screen.type,
    background: screen.background,
    blocks: screen.blocks.map((b) => ({ id: b.id, type: b.type, data: b.data })),
  };
}

// ============================================================
// Mutation handlers — applied via project store
// ============================================================

export interface RewriteBlockArgs {
  screenId: string;
  blockId: string;
  newText: string;
  rationale?: string;
}

export function applyRewriteBlockText(args: RewriteBlockArgs): { ok: boolean; message: string } {
  const { updateBlock, project } = useProjectStore.getState();
  if (!project) return { ok: false, message: 'No project loaded' };
  const screen = project.screens.find((s) => s.id === args.screenId);
  if (!screen) return { ok: false, message: 'Screen not found' };
  const block = screen.blocks.find((b) => b.id === args.blockId);
  if (!block) return { ok: false, message: 'Block not found' };

  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'callout':
    case 'warning':
    case 'note':
      updateBlock(args.screenId, args.blockId, { text: args.newText });
      return { ok: true, message: `Updated ${block.type} text.` };
    case 'bulletList':
    case 'numberedList': {
      const items = args.newText.split('\n').map((l) => l.trim()).filter(Boolean);
      updateBlock(args.screenId, args.blockId, { items });
      return { ok: true, message: `Updated ${block.type} (${items.length} items).` };
    }
    default:
      return { ok: false, message: `Cannot rewrite block of type ${block.type}` };
  }
}

export interface RestructureArgs {
  screenId: string;
  blockId: string;
  newBlocks: Array<{
    type: string;
    text?: string;
    level?: 1 | 2 | 3;
    variant?: string;
    title?: string;
    items?: string[];
    accordionItems?: { title: string; content: string }[];
  }>;
  rationale?: string;
}

export function applyRestructure(args: RestructureArgs): { ok: boolean; message: string } {
  const { project } = useProjectStore.getState();
  if (!project) return { ok: false, message: 'No project loaded' };
  const screen = project.screens.find((s) => s.id === args.screenId);
  if (!screen) return { ok: false, message: 'Screen not found' };
  const idx = screen.blocks.findIndex((b) => b.id === args.blockId);
  if (idx === -1) return { ok: false, message: 'Block not found' };

  const newBlocks: Block[] = args.newBlocks.map((nb) => {
    const id = uuid();
    switch (nb.type) {
      case 'heading':
        return { id, type: 'heading', data: { level: nb.level ?? 2, text: nb.text ?? '' } };
      case 'paragraph':
        return { id, type: 'paragraph', data: { text: nb.text ?? '' } };
      case 'bulletList':
        return { id, type: 'bulletList', data: { items: nb.items ?? [] } };
      case 'numberedList':
        return { id, type: 'numberedList', data: { items: nb.items ?? [] } };
      case 'callout':
      case 'note':
        return {
          id,
          type: nb.type as any,
          data: { variant: nb.variant ?? 'info', title: nb.title ?? '', text: nb.text ?? '' },
        };
      case 'accordion':
        return { id, type: 'accordion', data: { items: nb.accordionItems ?? [] } };
      default:
        return { id, type: 'paragraph', data: { text: nb.text ?? '' } };
    }
  });

  const blocks = [...screen.blocks];
  blocks.splice(idx, 1, ...newBlocks);
  useProjectStore.getState().updateScreen(args.screenId, { blocks });
  return { ok: true, message: `Replaced 1 block with ${newBlocks.length} blocks.` };
}

export interface GenerateImageArgs {
  screenId: string;
  prompt: string;
  placement: 'background' | 'block';
  altText: string;
  rationale?: string;
  // injected after image gen
  assetId?: string;
  imageUrl?: string;
}

export function applyImagePlacement(args: GenerateImageArgs): { ok: boolean; message: string } {
  if (!args.assetId) return { ok: false, message: 'No image assetId provided' };
  const { project, updateScreen, addBlock } = useProjectStore.getState();
  if (!project) return { ok: false, message: 'No project loaded' };
  const screen = project.screens.find((s) => s.id === args.screenId);
  if (!screen) return { ok: false, message: 'Screen not found' };

  if (args.placement === 'background') {
    updateScreen(args.screenId, {
      background: {
        ...(screen.background || { type: 'image' }),
        type: 'image',
        imageAssetId: args.assetId,
      },
    });
    return { ok: true, message: 'Image set as screen background.' };
  } else {
    addBlock(args.screenId, {
      id: uuid(),
      type: 'image',
      data: { assetId: args.assetId, altText: args.altText, width: 'normal', align: 'center' },
    });
    return { ok: true, message: 'Image inserted as block.' };
  }
}

// Human-readable description for the suggestion card
export function describeToolCall(name: string, args: Record<string, unknown>): string {
  const project = useProjectStore.getState().project;
  const findScreen = (id?: string) => project?.screens.find((s) => s.id === id);
  switch (name) {
    case 'rewrite_block_text': {
      const s = findScreen(args.screenId as string);
      return `Rewrite a block on “${s?.title ?? '?'}” — ${(args.rationale as string) || 'light edit'}`;
    }
    case 'restructure_paragraph_to_blocks': {
      const s = findScreen(args.screenId as string);
      const n = (args.newBlocks as unknown[])?.length ?? 0;
      return `Restructure a paragraph on “${s?.title ?? '?'}” into ${n} blocks`;
    }
    case 'generate_image_for_screen': {
      const s = findScreen(args.screenId as string);
      return `Generate image for “${s?.title ?? '?'}” (${args.placement}) — “${(args.prompt as string)?.slice(0, 80)}…”`;
    }
    default:
      return name;
  }
}

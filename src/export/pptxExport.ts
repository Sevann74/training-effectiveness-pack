import PptxGenJS from 'pptxgenjs';
import type { CourseProject, Block, Screen } from '@/models/types';

/**
 * Exports the course to a .pptx file that can be opened in PowerPoint
 * and imported into Articulate Storyline (File > Import > PowerPoint).
 *
 * Note on Storyline import: Storyline imports each slide as a Storyline slide,
 * preserving text and images. Interactive elements (flip cards, accordions,
 * tabs) are flattened into their content — authors then rebuild interactions
 * in Storyline. This is the standard Storyline import workflow.
 */
export async function generatePptxBlob(project: CourseProject): Promise<Blob> {
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_WIDE'; // 16:9
  pptx.title = project.title;
  pptx.author = 'Authoring Tool';
  pptx.company = 'Generated Course';

  const theme = project.theme;
  const brand = theme.primaryColor.replace('#', '');
  const brandDark = darken(theme.primaryColor, 30).replace('#', '');

  // Add slides per screen
  for (const screen of project.screens) {
    addSlideForScreen(pptx, screen, brand, brandDark, theme.fontFamily);
  }

  // pptxgenjs returns Blob in browser when given outputType blob
  const blob = await pptx.write({ outputType: 'blob' }) as Blob;
  return blob;
}

function addSlideForScreen(
  pptx: PptxGenJS,
  screen: Screen,
  brand: string,
  brandDark: string,
  fontFamily: string
) {
  // Special layout for title screens
  if (screen.type === 'title') {
    const slide = pptx.addSlide();
    slide.background = { color: brand };
    slide.addText(screen.title, {
      x: 0.5, y: 2.5, w: 12, h: 1.5,
      fontSize: 44, bold: true, color: 'FFFFFF', align: 'center',
      fontFace: fontFamily.split(',')[0] || 'Inter',
    });
    const tagline = screen.blocks.find((b) => b.type === 'paragraph');
    if (tagline) {
      slide.addText(String((tagline.data as any).text || ''), {
        x: 1, y: 4.5, w: 11, h: 1,
        fontSize: 18, color: 'FFFFFF', align: 'center',
        fontFace: fontFamily.split(',')[0] || 'Inter',
      });
    }
    return;
  }

  // Quiz screens: one slide per question
  if ((screen.type === 'finalQuiz' || screen.type === 'knowledgeCheck') && screen.quizQuestions?.length) {
    screen.quizQuestions.forEach((q, qi) => {
      const slide = pptx.addSlide();
      addHeader(slide, screen.title + ' — Q' + (qi + 1), brand, fontFamily);
      slide.addText(q.text, {
        x: 0.6, y: 1.5, w: 12, h: 1,
        fontSize: 22, bold: true, color: '0F172A',
        fontFace: fontFamily.split(',')[0] || 'Inter',
      });
      const optList = (q.options || []).map((o, i) => ({
        text: `${String.fromCharCode(65 + i)}. ${o.text}${o.isCorrect ? '  ✓' : ''}`,
        options: { color: o.isCorrect ? brand : '475569', bold: o.isCorrect },
      }));
      slide.addText(optList as any, {
        x: 0.6, y: 2.8, w: 12, h: 3.5,
        fontSize: 18, fontFace: fontFamily.split(',')[0] || 'Inter',
        paraSpaceAfter: 8,
      });
      if (q.feedbackCorrect) {
        slide.addText(`Feedback (correct): ${q.feedbackCorrect}`, {
          x: 0.6, y: 6.3, w: 12, h: 0.5,
          fontSize: 11, italic: true, color: '64748B',
        });
      }
    });
    return;
  }

  // Standard content slide
  const slide = pptx.addSlide();
  addHeader(slide, screen.title, brand, fontFamily);

  let y = 1.3;
  const maxY = 6.8;

  for (const block of screen.blocks) {
    if (y > maxY) break; // Overflow — would need slide continuation. For MVP, truncate.
    const consumed = addBlockToSlide(slide, block, y, brand, brandDark, fontFamily);
    y += consumed + 0.2;
  }
}

function addHeader(slide: any, title: string, brand: string, fontFamily: string) {
  // Brand color accent bar
  slide.addShape('rect', { x: 0, y: 0, w: 13.33, h: 0.15, fill: { color: brand } });
  // Screen title
  slide.addText(title, {
    x: 0.6, y: 0.35, w: 12, h: 0.7,
    fontSize: 28, bold: true, color: '0F172A',
    fontFace: fontFamily.split(',')[0] || 'Inter',
  });
}

function addBlockToSlide(
  slide: any,
  block: Block,
  y: number,
  brand: string,
  _brandDark: string,
  fontFamily: string
): number {
  const d = block.data as Record<string, any>;
  const font = fontFamily.split(',')[0] || 'Inter';

  switch (block.type) {
    case 'heading': {
      const sizes: Record<number, number> = { 1: 26, 2: 22, 3: 18 };
      slide.addText(d.text || 'Untitled', {
        x: 0.6, y, w: 12, h: 0.5,
        fontSize: sizes[d.level || 2] || 22, bold: true, color: '0F172A', fontFace: font,
      });
      return 0.55;
    }
    case 'paragraph': {
      const text = String(d.text || '');
      const lines = Math.max(1, Math.ceil(text.length / 110));
      const h = Math.min(3, 0.35 * lines);
      slide.addText(text, {
        x: 0.6, y, w: 12, h,
        fontSize: 14, color: '334155', fontFace: font,
      });
      return h;
    }
    case 'bulletList':
    case 'numberedList': {
      const items = (d.items as string[]) || [];
      const isNumbered = block.type === 'numberedList';
      const textItems = items.map((i) => ({
        text: i,
        options: { bullet: isNumbered ? { type: 'number' as const } : true, color: '334155' },
      }));
      const h = Math.min(4, items.length * 0.35);
      slide.addText(textItems as any, {
        x: 0.8, y, w: 11.8, h,
        fontSize: 14, fontFace: font, paraSpaceAfter: 4,
      });
      return h;
    }
    case 'image': {
      if (d.url) {
        try {
          slide.addImage({ path: d.url, x: 0.6, y, w: 12, h: 3.5, sizing: { type: 'contain', w: 12, h: 3.5 } });
        } catch {
          slide.addText('[Image: ' + (d.altText || d.url) + ']', {
            x: 0.6, y, w: 12, h: 0.4, fontSize: 11, italic: true, color: '94A3B8',
          });
          return 0.5;
        }
        return 3.6;
      }
      return 0;
    }
    case 'callout':
    case 'warning':
    case 'note': {
      const colors: Record<string, { bg: string; fg: string }> = {
        info: { bg: 'EFF6FF', fg: '1E40AF' },
        warning: { bg: 'FFFBEB', fg: 'B45309' },
        note: { bg: 'F8FAFC', fg: '475569' },
        tip: { bg: 'ECFDF5', fg: '047857' },
        important: { bg: 'FEF2F2', fg: 'B91C1C' },
      };
      const c = colors[d.variant as string] || colors.info;
      slide.addShape('rect', {
        x: 0.6, y, w: 12, h: 1,
        fill: { color: c.bg }, line: { color: c.fg, width: 1 },
      });
      slide.addText(
        [
          { text: (d.title ? d.title + '\n' : ''), options: { bold: true, color: c.fg, fontSize: 14 } },
          { text: d.text || '', options: { color: '334155', fontSize: 12 } },
        ],
        { x: 0.8, y: y + 0.1, w: 11.6, h: 0.8, fontFace: font, valign: 'middle' }
      );
      return 1.1;
    }
    case 'accordion':
    case 'tabs': {
      const items = (d.items as any[]) || [];
      const lines = items.map((it) => ({
        text: '• ' + (it.title || it.label) + ': ' + (it.content || ''),
        options: { color: '334155' },
      }));
      const h = Math.min(4, items.length * 0.5);
      slide.addText(lines as any, {
        x: 0.6, y, w: 12, h,
        fontSize: 13, fontFace: font, paraSpaceAfter: 6,
      });
      return h;
    }
    case 'cards': {
      const items = (d.items as { front: string; back: string }[]) || [];
      // Render as a 2-column grid of boxes
      const cols = 2;
      const cellW = 5.9;
      const cellH = 1.4;
      items.slice(0, 4).forEach((it, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = 0.6 + col * (cellW + 0.2);
        const cy = y + row * (cellH + 0.2);
        slide.addShape('roundRect', {
          x: cx, y: cy, w: cellW, h: cellH,
          fill: { color: brand }, line: { color: brand },
          rectRadius: 0.1,
        });
        slide.addText(
          [
            { text: it.front + '\n', options: { bold: true, color: 'FFFFFF', fontSize: 16 } },
            { text: it.back, options: { color: 'FFFFFF', fontSize: 11 } },
          ],
          { x: cx + 0.2, y: cy + 0.15, w: cellW - 0.4, h: cellH - 0.3, fontFace: font, valign: 'top' }
        );
      });
      return Math.ceil(items.length / cols) * (cellH + 0.2);
    }
    case 'steps': {
      const items = (d.items as { title: string; description: string }[]) || [];
      let consumedY = 0;
      items.forEach((it, i) => {
        slide.addShape('ellipse', {
          x: 0.6, y: y + consumedY, w: 0.5, h: 0.5,
          fill: { color: brand }, line: { color: brand },
        });
        slide.addText(String(i + 1), {
          x: 0.6, y: y + consumedY, w: 0.5, h: 0.5,
          fontSize: 14, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle',
        });
        slide.addText(
          [
            { text: it.title + '\n', options: { bold: true, fontSize: 14, color: '0F172A' } },
            { text: it.description, options: { fontSize: 11, color: '475569' } },
          ],
          { x: 1.3, y: y + consumedY, w: 11.3, h: 0.7, fontFace: font, valign: 'top' }
        );
        consumedY += 0.85;
      });
      return consumedY;
    }
    case 'table': {
      const headers = (d.headers as string[]) || [];
      const rows = (d.rows as string[][]) || [];
      const tableRows: any[] = [
        headers.map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: brand } } })),
        ...rows.map((r) => r.map((c) => ({ text: c, options: { color: '334155' } }))),
      ];
      slide.addTable(tableRows, {
        x: 0.6, y, w: 12,
        fontSize: 12, fontFace: font,
        border: { type: 'solid', color: 'E2E8F0', pt: 1 },
      });
      return (rows.length + 1) * 0.35;
    }
    default:
      return 0;
  }
}

function darken(hex: string, amount: number): string {
  const m = hex.replace('#', '').match(/.{2}/g);
  if (!m) return hex;
  const [r, g, b] = m.map((x) => Math.max(0, parseInt(x, 16) - amount));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

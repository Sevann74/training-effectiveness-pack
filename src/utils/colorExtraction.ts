function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
}

function getColorDistance(c1: [number, number, number], c2: [number, number, number]): number {
  return Math.sqrt(
    Math.pow(c1[0] - c2[0], 2) +
    Math.pow(c1[1] - c2[1], 2) +
    Math.pow(c1[2] - c2[2], 2)
  );
}

function getSaturation(rgb: [number, number, number]): number {
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  return max === 0 ? 0 : (max - min) / max;
}

function extractPaletteFromCanvas(canvas: HTMLCanvasElement, colorCount: number = 5): [number, number, number][] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = imageData.data;
  const colorMap = new Map<string, { rgb: [number, number, number]; count: number }>();

  // Sample every 10th pixel to improve performance
  for (let i = 0; i < pixels.length; i += 40) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const a = pixels[i + 3];

    // Skip transparent and very light/dark pixels
    if (a < 128 || (r > 240 && g > 240 && b > 240) || (r < 15 && g < 15 && b < 15)) continue;

    // Quantize to reduce color variations
    const qr = Math.round(r / 10) * 10;
    const qg = Math.round(g / 10) * 10;
    const qb = Math.round(b / 10) * 10;
    const key = `${qr},${qg},${qb}`;

    const existing = colorMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      colorMap.set(key, { rgb: [qr, qg, qb], count: 1 });
    }
  }

  // Sort by count and saturation
  const colors = Array.from(colorMap.values())
    .sort((a, b) => {
      const satA = getSaturation(a.rgb);
      const satB = getSaturation(b.rgb);
      return (b.count * satB) - (a.count * satA);
    });

  // Pick diverse colors
  const palette: [number, number, number][] = [];
  for (const color of colors) {
    if (palette.length >= colorCount) break;
    
    // Ensure this color is different enough from already selected colors
    const isDifferent = palette.every(c => getColorDistance(c, color.rgb) > 50);
    if (isDifferent || palette.length === 0) {
      palette.push(color.rgb);
    }
  }

  return palette;
}

export async function extractColorsFromImage(file: File): Promise<{
  primary: string;
  secondary: string;
  accent: string;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSize = 200;
        const scale = Math.min(maxSize / img.width, maxSize / img.height);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to get canvas context');
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const palette = extractPaletteFromCanvas(canvas, 5);

        if (palette.length < 3) {
          resolve({
            primary: '#0d9488',
            secondary: '#0ea5e9',
            accent: '#f59e0b',
          });
          return;
        }

        const primary = rgbToHex(...palette[0]);
        const secondary = rgbToHex(...palette[1]);
        const accent = rgbToHex(...palette[2]);

        resolve({ primary, secondary, accent });
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = () => reject(new Error('Failed to load image'));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function adjustColorBrightness(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0xff) + percent));
  return rgbToHex(r, g, b);
}

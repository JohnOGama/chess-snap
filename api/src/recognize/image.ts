import sharp from 'sharp';

export interface Raw {
  data: Buffer;
  width: number;
  height: number;
}

export async function loadRgb(input: Buffer, maxSide = 1600): Promise<Raw> {
  const { data, info } = await sharp(input, { limitInputPixels: 40_000_000 })
    .rotate() // honour EXIF orientation
    .flatten({ background: '#ffffff' })
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export type Rgb = [number, number, number];

export const distance = (a: Rgb, b: Rgb) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
};

export const medianColor = (colors: Rgb[]): Rgb => [
  median(colors.map((c) => c[0])),
  median(colors.map((c) => c[1])),
  median(colors.map((c) => c[2])),
];

export const pixel = (img: Raw, x: number, y: number): Rgb => {
  const i = (y * img.width + x) * 3;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
};

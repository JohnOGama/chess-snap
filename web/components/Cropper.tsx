'use client';

import { useRef, useState } from 'react';

/** Lets the user drag a square around the board when auto-detection fails. */
export default function Cropper({ src, onCrop }: { src: string; onCrop: (file: Blob) => void }) {
  const image = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<{ x: number; y: number; size: number } | null>(null);

  const point = (e: React.PointerEvent) => {
    const r = image.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - r.left, 0), r.width),
      y: Math.min(Math.max(e.clientY - r.top, 0), r.height),
    };
  };

  const crop = () => {
    const img = image.current!;
    const scale = img.naturalWidth / img.clientWidth;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.round(box!.size * scale);
    canvas
      .getContext('2d')!
      .drawImage(img, box!.x * scale, box!.y * scale, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && onCrop(blob), 'image/png');
  };

  return (
    <div className="cropper">
      <p>Drag from one corner of the board to the opposite corner, then read it again.</p>
      <div
        className="crop-area"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = point(e);
          setBox(null);
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const a = start.current;
          const b = point(e);
          const r = image.current!.getBoundingClientRect();
          const dx = b.x < a.x ? -1 : 1;
          const dy = b.y < a.y ? -1 : 1;
          const size = Math.min(
            Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)),
            dx < 0 ? a.x : r.width - a.x,
            dy < 0 ? a.y : r.height - a.y,
          );
          setBox({ x: dx < 0 ? a.x - size : a.x, y: dy < 0 ? a.y - size : a.y, size });
        }}
        onPointerUp={() => (start.current = null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={image} src={src} alt="Your upload" draggable={false} />
        {box && <div className="crop-box" style={{ left: box.x, top: box.y, width: box.size, height: box.size }} />}
      </div>
      <button className="primary" disabled={!box || box.size < 80} onClick={crop}>
        Read selected area
      </button>
    </div>
  );
}

'use client';

import { useEffect, useRef } from 'react';

const COLORS = ['#111214', '#f0d9b5', '#b58863', '#ffd640', '#22c55e', '#ef4444', '#3b82f6', '#ec4899'];
const GRAVITY = 0.2;
const DRAG = 0.978;
const LIFE_MS = 5500;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  spin: number;
  angle: number;
  flip: number;
  flipSpeed: number;
  wobble: number;
  color: string;
  round: boolean;
}

/** Shoot `count` pieces from (x, y) in a cone around `angle` (radians, 0 = right, -PI/2 = up). */
function burst(bits: Bit[], x: number, y: number, angle: number, spread: number, speed: number, count: number) {
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.55 + Math.random() * 0.6);
    const size = 7 + Math.random() * 6;
    bits.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      w: size,
      h: size * (0.4 + Math.random() * 0.3),
      spin: (Math.random() - 0.5) * 0.3,
      angle: Math.random() * Math.PI,
      flip: Math.random() * Math.PI,
      flipSpeed: 0.08 + Math.random() * 0.12,
      wobble: Math.random() * Math.PI * 2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      round: Math.random() < 0.15,
    });
  }
}

/**
 * A full-screen confetti blast on a canvas: paper bursts from both bottom
 * corners and from the middle of its parent (the board), flutters as it flips,
 * slows in the air and falls.
 */
export default function Confetti() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth;
    const H = window.innerHeight;
    el.width = W * dpr;
    el.height = H * dpr;
    ctx.scale(dpr, dpr);

    const bits: Bit[] = [];
    const speed = Math.max(20, H / 26);
    burst(bits, 0, H, -Math.PI / 3, 0.9, speed * 1.15, 90); // bottom-left cannon
    burst(bits, W, H, (-2 * Math.PI) / 3, 0.9, speed * 1.15, 90); // bottom-right cannon
    const r = el.parentElement?.getBoundingClientRect();
    const o = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: W / 2, y: H * 0.45 };
    burst(bits, o.x, o.y, -Math.PI / 2, Math.PI * 1.6, speed * 0.7, 80); // pop from the board

    const started = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const age = now - started;
      ctx.clearRect(0, 0, W, H);
      const fade = Math.min(1, Math.max(0, (LIFE_MS - age) / 900));
      let alive = 0;
      for (const b of bits) {
        b.vx *= DRAG;
        b.vy = b.vy * DRAG + GRAVITY;
        b.wobble += 0.12;
        b.x += b.vx + Math.sin(b.wobble) * 0.9;
        b.y += b.vy;
        b.angle += b.spin;
        b.flip += b.flipSpeed;
        if (b.y > H + 40) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.scale(1, Math.cos(b.flip)); // paper turning over
        ctx.fillStyle = b.color;
        if (b.round) {
          ctx.beginPath();
          ctx.arc(0, 0, b.h * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        }
        ctx.restore();
      }
      if (alive && age < LIFE_MS) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, W, H);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvas} className="confetti" aria-hidden />;
}

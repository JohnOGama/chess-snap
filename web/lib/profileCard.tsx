import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { challengeStats } from './progress';
import { ratingLevel } from './rating';

/**
 * The profile card: a designed picture of a profile for Facebook. 1200x630 is the link preview of
 * /profile/<id>; 1080x1080 is the "Facebook card" download. Drawn on the server from GET /api/profile/:id.
 */
export interface Shared {
  name: string;
  founder: number | null;
  streak: { current: number; puzzleRating: number | null };
  challenges: { fen: string; result: string; at: number }[];
}

const INK = '#111214';
const GREY = '#6b6f76';
const LIGHT = '#f3ebdc';
const DARK = '#e3d2b4';

// ponytail: read from disk, which works because `next start` runs in web/; move to fetch if the app is ever deployed standalone.
const file = (path: string) => readFile(join(process.cwd(), path));
const svg = (path: string) => file(path).then((b) => `data:image/svg+xml;base64,${b.toString('base64')}`);
const assets = Promise.all([svg('app/icon.svg'), file('assets/fonts/Geist-Regular.ttf'), file('assets/fonts/Geist-Bold.ttf')]);

async function load(id: string): Promise<Shared | null> {
  const r = await fetch(`${process.env.API_ORIGIN}/api/profile/${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
  return r?.ok ? r.json() : null;
}

function Stat({ value, label, size }: { value: string; label: string; size: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <span style={{ fontSize: size, fontWeight: 700, color: INK, lineHeight: 1, letterSpacing: -2 }}>{value}</span>
      <span style={{ fontSize: Math.round(size * 0.32), color: GREY, marginTop: 12, lineHeight: 1.25 }}>{label}</span>
    </div>
  );
}

export async function profileCard(id: string, width: number, height: number) {
  return drawCard(await load(id), width, height);
}

/** Draws the card for a loaded profile (null: an unknown id, drawn as a generic player). */
export async function drawCard(p: Shared | null, width: number, height: number) {
  const [logo, regular, bold] = await assets;
  const square = width === height;
  const rating = p?.streak.puzzleRating ?? null;
  const level = rating === null ? null : ratingLevel(rating);
  const solved = p ? challengeStats(p.challenges.map((g) => ({ ...g, kind: 'computer' }))).solved : 0;
  const piece = await svg(`public/sets/cburnett/${level?.piece ?? 'wN'}.svg`);
  const cell = square ? 110 : 96;
  const pad = square ? 80 : 64;

  return new ImageResponse(
    (
      <div style={{ width, height, display: 'flex', position: 'relative', background: '#ffffff', fontFamily: 'Geist', overflow: 'hidden' }}>
        {/* A corner of a board in the app's colours, top right, with the rating's level piece standing on it. */}
        <div style={{ position: 'absolute', right: -cell, top: -cell, width: cell * 4, height: cell * 4, display: 'flex', flexWrap: 'wrap' }}>
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} style={{ width: cell, height: cell, background: (Math.floor(i / 4) + i) % 2 ? DARK : LIGHT }} />
          ))}
        </div>
        <img src={piece} width={cell * 1.7} height={cell * 1.7} style={{ position: 'absolute', right: cell * 0.65, top: cell * 0.65 }} />

        <div style={{ display: 'flex', flexDirection: 'column', padding: pad, width: '100%', height: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img src={logo} width={52} height={52} />
            <span style={{ fontSize: 32, fontWeight: 700, color: INK }}>Chess Snap</span>
          </div>

          <span style={{ fontSize: square ? 88 : 62, fontWeight: 700, color: INK, letterSpacing: -2, lineHeight: 1.05, marginTop: square ? 230 : 34, maxWidth: width - pad * 2 - (square ? 0 : cell * 3) }}>
            {p?.name ?? 'A Chess Snap player'}
          </span>
          {p?.founder != null && (
            <div style={{ display: 'flex', marginTop: square ? 22 : 16 }}>
              <span style={{ display: 'flex', alignItems: 'center', background: '#2a2112', color: '#f5d77a', borderRadius: 999, padding: square ? '12px 26px' : '9px 22px', fontSize: square ? 32 : 24, fontWeight: 700 }}>
                Founding member #{p.founder}
              </span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 40, marginTop: 'auto', paddingTop: square ? 32 : 24, borderTop: `2px solid #ececec` }}>
            <Stat size={square ? 96 : 64} value={rating === null ? '–' : String(rating)} label={level ? `puzzle rating, ${level.name} level` : 'puzzle rating'} />
            <Stat size={square ? 96 : 64} value={String(p?.streak.current ?? 0)} label="day streak" />
            <Stat size={square ? 96 : 64} value={String(solved)} label="screenshot challenges solved" />
          </div>

          <span style={{ marginTop: square ? 48 : 22, fontSize: square ? 28 : 22, color: GREY }}>Snap a chess puzzle, see the answer. chess-snap.ogama.one</span>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: 'Geist', data: regular, weight: 400, style: 'normal' },
        { name: 'Geist', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
}

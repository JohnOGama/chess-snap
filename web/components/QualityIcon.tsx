import { QUALITY, type Quality } from '../lib/moveQuality';

/** White marks drawn on a 24×24 grid, centred in the coloured circle. Our own drawings. */
const MARKS: Record<Quality, React.ReactNode> = {
  brilliant: <Bangs text="!!" />,
  great: <Bangs text="!" />,
  best: <path d="M12 5.2l2 4.3 4.6.5-3.4 3.2.9 4.6L12 15.5l-4.1 2.3.9-4.6L5.4 10l4.6-.5z" fill="#fff" />,
  excellent: (
    <path
      d="M7 11h2.2v6.5H7zM10.4 17.5V11l2.7-4.3c.6-.9 2-.4 1.9.7l-.4 2.8h2.8c.9 0 1.6.9 1.3 1.8l-1.5 4.4c-.3.7-.9 1.1-1.6 1.1z"
      fill="#fff"
    />
  ),
  good: <path d="M7.2 12.4l3.1 3.1 6.5-6.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  book: (
    <path
      d="M5.5 7.5c2.3-.6 4.4-.3 6 .9v9c-1.6-1.1-3.7-1.4-6-.8zM18.5 7.5c-2.3-.6-4.4-.3-6 .9v9c1.6-1.1 3.7-1.4 6-.8z"
      fill="#fff"
    />
  ),
  inaccuracy: <Bangs text="?!" />,
  mistake: <Bangs text="?" />,
  miss: <path d="M8.3 8.3l7.4 7.4M15.7 8.3l-7.4 7.4" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />,
  blunder: <Bangs text="??" />,
};

function Bangs({ text }: { text: string }) {
  return (
    <text
      x="12"
      y="16.6"
      textAnchor="middle"
      fill="#fff"
      fontFamily="Arial, Helvetica, sans-serif"
      fontWeight="900"
      fontSize={text.length > 1 ? 11.5 : 14}
      letterSpacing={text.length > 1 ? -0.3 : 0}
    >
      {text}
    </text>
  );
}

/** A rating as a coloured circle with a white mark (badge on the board, move list, panel line). */
export default function QualityIcon({ quality, size = 20 }: { quality: Quality; size?: number }) {
  const q = QUALITY[quality];
  return (
    <svg className="quality-icon" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={q.label}>
      <circle cx="12" cy="12" r="11.5" fill={q.color} />
      <circle cx="12" cy="12" r="11.5" fill="url(#q-shine)" />
      <defs>
        <linearGradient id="q-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#000" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {MARKS[quality]}
    </svg>
  );
}

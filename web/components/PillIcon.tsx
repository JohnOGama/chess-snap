/** Small colour pictures for the home buttons, drawn here (no image files). */
const ICONS = {
  // A friendly computer: the opponent in "vs Computer".
  computer: (
    <>
      <rect x="3" y="4" width="26" height="19" rx="4" fill="#3f4a5c" />
      <rect x="5.5" y="6.5" width="21" height="14" rx="2.5" fill="#7cc4ff" />
      <circle cx="12.5" cy="12" r="1.8" fill="#1f2a44" />
      <circle cx="19.5" cy="12" r="1.8" fill="#1f2a44" />
      <path d="M12 16q4 3 8 0" fill="none" stroke="#1f2a44" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="13" y="23" width="6" height="3" fill="#8a94a3" />
      <rect x="9" y="26" width="14" height="3" rx="1.5" fill="#b9c1cc" />
    </>
  ),
  // A puzzle piece with a pawn on it.
  puzzles: (
    <g transform="translate(2.5 0)">
      <path d="M5 11h5.5a3.5 3.5 0 1 1 7 0H23v5.5a3.5 3.5 0 1 1 0 7V29H5v-5.5a3.5 3.5 0 1 0 0-7z" fill="#f59e0b" />
      <path d="M5 23.5V29h18v-2H7v-3.5z" fill="#d97706" />
      <circle cx="14" cy="15.5" r="2.4" fill="#fff7e6" />
      <path d="M11.2 25.5c0-3 1.3-5 2.8-5s2.8 2 2.8 5z" fill="#fff7e6" />
    </g>
  ),
  // A pencil drawing on a corner of a board: make your own puzzle.
  create: (
    <>
      <rect x="2" y="10" width="10" height="10" rx="1" fill="#f0d9b5" />
      <rect x="12" y="10" width="10" height="10" fill="#b58863" />
      <rect x="2" y="20" width="10" height="10" fill="#b58863" />
      <rect x="12" y="20" width="10" height="10" rx="1" fill="#f0d9b5" />
      <g transform="rotate(45 22 13)">
        <rect x="19.5" y="0" width="5" height="4" rx="1.2" fill="#f472b6" />
        <rect x="19.5" y="3.5" width="5" height="1.5" fill="#cbd5e1" />
        <rect x="19.5" y="5" width="5" height="14" fill="#facc15" />
        <rect x="22" y="5" width="2.5" height="14" fill="#eab308" />
        <path d="M19.5 19h5L22 24z" fill="#f5d0a9" />
        <path d="M21.1 22.2h1.8L22 24z" fill="#334155" />
      </g>
    </>
  ),
};

export default function PillIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="pill-icon" viewBox="0 0 32 32" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

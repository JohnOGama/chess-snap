'use client';

import { useEffect, useState } from 'react';
import { currentTheme, setTheme, type Theme } from '../lib/theme';

/** Light/dark switch: for the app rail (icon and label, like the sound switch), or a `row` with a switch for the phone menu. */
export default function ThemeToggle({ row = false }: { row?: boolean }) {
  const [theme, setState] = useState<Theme>('light');
  useEffect(() => setState(currentTheme()), []);
  const next = theme === 'dark' ? 'light' : 'dark';
  const flip = () => {
    setTheme(next);
    setState(next);
  };
  if (row) {
    return (
      <button className="sheet-row" role="switch" aria-checked={theme === 'dark'} onClick={flip}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </svg>
        Dark mode
        <span className="switch" aria-hidden />
      </button>
    );
  }
  return (
    <button
      className="rail-item"
      aria-label={`Switch to ${next} mode`}
      onClick={flip}
    >
      <svg viewBox="0 0 24 24" aria-hidden>
        {theme === 'dark' ? (
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
          />
        ) : (
          <path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        )}
      </svg>
      <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}

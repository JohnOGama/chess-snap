import type { Metadata } from 'next';
import { Geist, Rubik } from 'next/font/google';
import DebugPanel from '../components/DebugPanel';
import { THEME_SCRIPT } from '../lib/theme';
import './globals.css';

const sans = Geist({ subsets: ['latin'], variable: '--sans' });
// The app screens' type: sturdy and a little rounded, like a game's (landing, pricing and legal pages keep Geist).
const game = Rubik({ subsets: ['latin', 'latin-ext'], variable: '--game' });

export const metadata: Metadata = {
  title: 'Chess Snap',
  description: 'Turn a chessboard screenshot into a board you can play. Free, no account.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before React loads, so the attribute differs from the server render.
    <html lang="en" className={`${sans.variable} ${game.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        {process.env.NODE_ENV === 'development' && <DebugPanel />}
      </body>
    </html>
  );
}

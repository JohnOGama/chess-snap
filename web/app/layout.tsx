import { SITE } from '../lib/site';
import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import DebugPanel from '../components/DebugPanel';
import { THEME_SCRIPT } from '../lib/theme';
import './globals.css';

const sans = Geist({ subsets: ['latin'], variable: '--sans' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: 'Chess Snap',
  description: 'Turn a chessboard screenshot into a board you can play. Free, no account.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before React loads, so the attribute differs from the server render.
    <html lang="en" className={sans.variable} suppressHydrationWarning>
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

import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import FooterLinks from '../../components/FooterLinks';
import Puzzles from '../../components/Puzzles';

export const metadata: Metadata = { title: 'Puzzles · Chess Snap' };

export default function PuzzlesPage() {
  return (
    <AppShell>
      <Puzzles />
      <footer className="app-foot">
        Puzzles from the Lichess puzzle database (CC0). <FooterLinks />
      </footer>
    </AppShell>
  );
}

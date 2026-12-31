import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import Puzzles from '../../components/Puzzles';

export const metadata: Metadata = { title: 'Puzzles · Chess Snap' };

export default function PuzzlesPage() {
  return (
    <AppShell>
      <Puzzles />
    </AppShell>
  );
}

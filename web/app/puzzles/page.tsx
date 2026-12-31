import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import Puzzles from '../../components/Puzzles';

export const metadata: Metadata = { title: 'Puzzles · Chess Snap' };

/** `?level=` opens a level (0 Pawn to 4 Queen); `&next=1` starts its next puzzle at once (from Home). */
export default async function PuzzlesPage({ searchParams }: { searchParams: Promise<{ level?: string; next?: string }> }) {
  const { level, next } = await searchParams;
  return (
    <AppShell>
      <Puzzles level={Math.min(4, Math.max(0, Number(level) || 0))} startNext={next === '1'} />
    </AppShell>
  );
}

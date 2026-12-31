import type { Metadata } from 'next';
import AppShell from '../../../components/AppShell';
import PublicProfile from '../../../components/PublicProfile';

export const metadata: Metadata = { title: 'A Chess Snap profile', description: 'Day streak, puzzles and screenshot challenges on Chess Snap.' };

/** A profile someone shared. Anyone with the link can open it; it shows totals only. */
export default async function SharedProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <PublicProfile id={id} />
    </AppShell>
  );
}

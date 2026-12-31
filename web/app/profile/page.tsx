import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import { GameReview } from '../../components/History';
import Profile from '../../components/Profile';

export const metadata: Metadata = { title: 'Profile · Chess Snap' };

/** `?tab=` opens a tab; `?game=` replays a past game from your history. */
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string | string[]; game?: string | string[] }> }) {
  const { tab, game } = await searchParams;
  return (
    <AppShell>
      {typeof game === 'string' ? (
        <GameReview id={game} />
      ) : (
        <Profile tab={typeof tab === 'string' ? tab : undefined} />
      )}
    </AppShell>
  );
}

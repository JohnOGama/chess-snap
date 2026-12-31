import type { Metadata } from 'next';
import AppShell from '../../../components/AppShell';
import OnlineGame from '../../../components/OnlineGame';

export const metadata: Metadata = { title: 'Online game · Chess Snap' };

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <OnlineGame id={id} />
    </AppShell>
  );
}

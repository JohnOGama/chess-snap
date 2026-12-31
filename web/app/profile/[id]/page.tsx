import type { Metadata } from 'next';
import AppShell from '../../../components/AppShell';
import FriendProfile from '../../../components/FriendProfile';

export const metadata: Metadata = { title: 'Friend · Chess Snap' };

export default async function FriendPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <FriendProfile id={id} />
    </AppShell>
  );
}

import type { Metadata } from 'next';
import AppShell from '../../../../components/AppShell';
import AddFriend from '../../../../components/AddFriend';

export const metadata: Metadata = { title: 'Add a friend · Chess Snap' };

export default async function AddFriendPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <AppShell>
      <AddFriend code={code} />
    </AppShell>
  );
}

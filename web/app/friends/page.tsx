import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import Friends from '../../components/Friends';

export const metadata: Metadata = { title: 'Friends · Chess Snap' };

export default function FriendsPage() {
  return (
    <AppShell>
      <Friends />
    </AppShell>
  );
}

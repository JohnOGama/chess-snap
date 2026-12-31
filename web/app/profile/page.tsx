import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import MyProfile from '../../components/MyProfile';

export const metadata: Metadata = { title: 'Your profile · Chess Snap' };

export default function ProfilePage() {
  return (
    <AppShell>
      <MyProfile />
    </AppShell>
  );
}

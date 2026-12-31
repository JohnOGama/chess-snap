import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import Home from '../../components/Home';

export const metadata: Metadata = { title: 'Home · Chess Snap' };

export default function HomePage() {
  return (
    <AppShell>
      <Home />
    </AppShell>
  );
}

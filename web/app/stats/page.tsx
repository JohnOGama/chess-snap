import type { Metadata } from 'next';
import AppShell from '../../components/AppShell';
import Stats from '../../components/Stats';

export const metadata: Metadata = { title: 'Stats · Chess Snap' };

export default function StatsPage() {
  return (
    <AppShell>
      <Stats />
    </AppShell>
  );
}

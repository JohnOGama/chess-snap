import type { Metadata } from 'next';
import AppShell from '../../../components/AppShell';
import FooterLinks from '../../../components/FooterLinks';
import OnlineGame from '../../../components/OnlineGame';

export const metadata: Metadata = { title: 'Online game · Chess Snap' };

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <OnlineGame id={id} />
      <footer className="app-foot">
        <FooterLinks />
      </footer>
    </AppShell>
  );
}

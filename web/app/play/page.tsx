import type { Metadata } from 'next';
import ChessSnap from '../../components/ChessSnap';

export const metadata: Metadata = { title: 'Play · Chess Snap' };

/** `?vs=computer` goes straight into a game against the computer (from Home). */
export default async function PlayPage({ searchParams }: { searchParams: Promise<{ vs?: string | string[] }> }) {
  const { vs } = await searchParams;
  return <ChessSnap key={vs === 'computer' ? 'vs' : 'start'} vsComputer={vs === 'computer'} />;
}

import type { Metadata } from 'next';
import ChessSnap from '../../components/ChessSnap';

export const metadata: Metadata = { title: 'Play · Chess Snap' };

export default function PlayPage() {
  return <ChessSnap />;
}

import { playBrilliant, playMove, playWrong } from './sound';

const NONE = { check: false, mate: false };

/** Every sound effect, for the /sounds page and the floating debugger. */
export const SOUNDS = [
  { group: 'Moves', name: 'Pawn', what: 'Light, bright tap', play: () => playMove({ piece: 'p' }, NONE) },
  { group: 'Moves', name: 'Knight', what: 'Medium tap', play: () => playMove({ piece: 'n' }, NONE) },
  { group: 'Moves', name: 'Bishop', what: 'Medium, a little brighter', play: () => playMove({ piece: 'b' }, NONE) },
  { group: 'Moves', name: 'Rook', what: 'Low, firm tap', play: () => playMove({ piece: 'r' }, NONE) },
  { group: 'Moves', name: 'Queen', what: 'Low-medium, full', play: () => playMove({ piece: 'q' }, NONE) },
  { group: 'Moves', name: 'King', what: 'Lowest, heaviest tap', play: () => playMove({ piece: 'k' }, NONE) },
  { group: 'Events', name: 'Capture', what: 'Sharp knock, a slide off the board, then a firm tap', play: () => playMove({ piece: 'n', captured: 'p' }, NONE) },
  { group: 'Events', name: 'Check', what: 'Tap, then a high ping', play: () => playMove({ piece: 'q' }, { check: true, mate: false }) },
  { group: 'Events', name: 'Checkmate', what: 'Tap, then a rising four-note chime', play: () => playMove({ piece: 'r' }, { check: true, mate: true }) },
  { group: 'Events', name: 'Brilliant', what: 'Quick upward sparkle, then a bright bell chord', play: () => playBrilliant() },
  { group: 'Events', name: 'Wrong', what: 'Low buzz', play: () => playWrong() },
];

import type { Metadata } from 'next';
import Link from 'next/link';
import AccountMenu from '../../components/AccountMenu';
import BackButton from '../../components/BackButton';

export const metadata: Metadata = { title: 'Licences · Chess Snap' };

const ITEMS = [
  {
    name: 'Stockfish 19 (stockfish.js)',
    use: 'The computer opponent and the Best move arrow. Runs in your browser.',
    authors: 'The Stockfish developers; WebAssembly build by Nathan Rugg and Chess.com',
    licence: 'GNU General Public License v3',
    links: [
      { label: 'Source code', href: 'https://github.com/nmrugg/stockfish.js' },
      { label: 'Stockfish', href: 'https://github.com/official-stockfish/Stockfish' },
      { label: 'Licence text', href: '/engine/Copying.txt' },
    ],
  },
  {
    name: 'cburnett pieces',
    use: 'Piece reading and the pictures on the home page.',
    authors: 'Colin M.L. Burnett',
    licence: 'GNU General Public License v2 or later',
    links: [{ label: 'Source', href: 'https://github.com/lichess-org/lila/tree/master/public/piece/cburnett' }],
  },
  {
    name: 'Merida pieces',
    use: 'Reading screenshots that use this style.',
    authors: 'Armando Hernandez Marroquin',
    licence: 'GNU General Public License v2 or later',
    links: [{ label: 'Source', href: 'https://github.com/lichess-org/lila/tree/master/public/piece/merida' }],
  },
  {
    name: 'Chessnut pieces',
    use: 'Reading screenshots that use this style.',
    authors: 'Alexis Luengas',
    licence: 'Apache License 2.0',
    links: [{ label: 'Source', href: 'https://github.com/lichess-org/lila/tree/master/public/piece/chessnut' }],
  },
  {
    name: 'Lichess puzzle database',
    use: 'Every puzzle on the Puzzles page.',
    authors: 'Lichess players and the lichess.org team',
    licence: 'Creative Commons CC0 (public domain)',
    links: [{ label: 'Source', href: 'https://database.lichess.org/#puzzles' }],
  },
  {
    name: 'chess.js',
    use: 'Move rules, check and checkmate.',
    authors: 'Jeff Hlywa',
    licence: 'BSD 2-Clause',
    links: [{ label: 'Source', href: 'https://github.com/jhlywa/chess.js' }],
  },
  {
    name: 'react-chessboard',
    use: 'The boards you drag pieces on.',
    authors: 'Ryan Gregory',
    licence: 'MIT',
    links: [{ label: 'Source', href: 'https://github.com/Clariity/react-chessboard' }],
  },
  {
    name: 'three.js',
    use: 'The 3D puzzle trail. Its tiles and pieces are drawn in code; there are no model files.',
    authors: 'The three.js authors',
    licence: 'MIT',
    links: [{ label: 'Source', href: 'https://github.com/mrdoob/three.js' }],
  },
  {
    name: 'Geist',
    use: 'The typeface, on the site and on profile cards (font files in web/assets/fonts).',
    authors: 'Vercel',
    licence: 'SIL Open Font License 1.1',
    links: [{ label: 'Source', href: 'https://github.com/vercel/geist-font' }],
  },
];

export default function Licenses() {
  return (
    <>
      <main className="app licences">
        <nav className="app-nav">
          <Link href="/" className="brand">
            <span className="mark" aria-hidden>♞</span>
            Chess Snap
          </Link>
          <span className="nav-links">
            <Link href="/">Home</Link>
            <AccountMenu />
          </span>
        </nav>
        <BackButton />
        <p>
          <b>Licences.</b> Chess Snap is built on these free and open-source projects. Thank you to everyone who made
          them.
        </p>
        <ul>
          {ITEMS.map((item) => (
            <li key={item.name} className="licence">
              <b>{item.name}</b>
              <p>{item.use}</p>
              <p>
                {item.authors}. {item.licence}.
              </p>
              <p className="licence-links">
                {item.links.map((l) => (
                  <a key={l.href} href={l.href}>
                    {l.label}
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

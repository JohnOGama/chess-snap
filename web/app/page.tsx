import Link from 'next/link';
import AccountMenu from '../components/AccountMenu';
import FooterLinks from '../components/FooterLinks';
import HeroBoard from '../components/HeroBoard';
import SoundToggle from '../components/SoundToggle';
import TestModeBanner from '../components/TestModeBanner';
import './landing.css';


/** A tiny board for the card pictures. Squares are numbered left to right, top to bottom. */
function Mini({ size, pieces, dots = [], outline, className = '' }: { size: number; pieces: Record<number, string>; dots?: number[]; outline?: number; className?: string }) {
  return (
    <div className={`mini ${className}`} style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
      {Array.from({ length: size * size }, (_, i) => (
        <span key={i} className={`${(Math.floor(i / size) + (i % size)) % 2 ? 'dk' : 'lt'}${i === outline ? ' outlined' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pieces[i] && <img src={`/sets/cburnett/${pieces[i]}.svg`} alt="" />}
          {dots.includes(i) && <i style={{ '--i': dots.indexOf(i) } as React.CSSProperties} />}
        </span>
      ))}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <TestModeBanner />
      <div className="column">
        <nav className="landing-nav">
          <Link href="/" className="brand">
            <span className="mark" aria-hidden>♞</span>
            Chess Snap
          </Link>
          <span className="nav-links">
            <Link href="/pricing">Pricing</Link>
            <SoundToggle />
            <AccountMenu />
          </span>
        </nav>

        <HeroBoard />

        <div className="copy">
          <p>
            <b>Saw a position? Play it out.</b> Drop in a screenshot of any chessboard and get a board you can move
            pieces on. Try the puzzle above: Black mates in two.
          </p>
          <p>
            <b>Wrong piece? One click.</b> Click any square to swap or remove its piece, pick who moves, then play with
            legal moves only.
          </p>
          <p className="soft">No install. Start free, no account needed.</p>
        </div>

        <div className="actions">
          <Link href="/play" className="pill dark">
            Try it now <span className="chip">Free to start</span>
          </Link>
          <Link href="/play" className="pill light">Start from an empty board</Link>
        </div>

        <p className="status">
          <span className="dot" aria-hidden /> <b>Reads lichess and chess.com</b> screenshots, book diagrams too
        </p>
      </div>

      <section id="how" className="column section">
        <h2>How it works</h2>
        <div className="cards">
          <article className="card card-shot" tabIndex={0}>
            <div className="art fan" aria-hidden>
              <span className="viewfinder"><b /><b /><b /><b /></span>
              <span className="flash" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/examples/lichess.png" alt="" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/examples/green.png" alt="" />
            </div>
            <h3>Screenshot any board</h3>
            <p>lichess, chess.com, a video or a book diagram. Keep all 64 squares in the picture.</p>
          </article>

          <article className="card card-read" tabIndex={0}>
            <div className="art timeline" aria-hidden>
              <div className="timeline-pieces">
                {['wP', 'bN', 'wB', 'bQ', 'wK'].map((p, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p} src={`/sets/cburnett/${p}.svg`} alt="" className={i === 0 || i === 4 ? 'faint' : ''} style={{ '--i': i } as React.CSSProperties} />
                ))}
              </div>
              <div className="track">
                <span className="progress" />
                {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
              </div>
              <div className="track-labels"><span>0 s</span><span>1.2 s</span></div>
            </div>
            <h3>Read in about a second</h3>
            <p>Paste with Ctrl+V or drop the file. Every square is read on our server, no AI service involved.</p>
          </article>

          <article className="card card-fix" tabIndex={0}>
            <div className="art" aria-hidden>
              <div className="fix">
                <Mini size={3} pieces={{ 0: 'bR', 4: 'wN', 8: 'wP' }} outline={4} />
                <div className="fix-picker">
                  {['wN', 'wB', 'wQ'].map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p} src={`/sets/cburnett/${p}.svg`} alt="" className={p === 'wB' ? 'on' : ''} />
                  ))}
                </div>
              </div>
            </div>
            <h3>Fix it with a click</h3>
            <p>Outlined squares are worth a second look. Click one to swap or remove its piece.</p>
          </article>

          <article className="card card-play" tabIndex={0}>
            <div className="art" aria-hidden>
              {/* Dots listed clockwise from one o'clock, so they appear in that order. */}
              <Mini size={5} pieces={{ 12: 'wN' }} dots={[3, 9, 19, 23, 21, 15, 5, 1]} className="knight-moves" />
            </div>
            <h3>Play the computer</h3>
            <p>Stockfish answers every move, from casual to full strength. It runs in your browser, free.</p>
          </article>
        </div>
      </section>

      <section className="column section">
        <div className="panel free">
          <p>
            <b>Free to start.</b> 3 screenshots a day, unlimited with Pro for ₱319 a month. Editing and playing the computer are always free.
          </p>
          <span className="actions">
            <Link href="/play" className="pill dark">
              Try it now <span className="chip">Free to start</span>
            </Link>
            <Link href="/pricing" className="pill light">See pricing</Link>
          </span>
        </div>
      </section>

      <footer className="column landing-foot">
        Works best with flat 2D screenshots. Photos of a real board may need a few fixes by hand.{' '}
        <FooterLinks />
      </footer>
    </div>
  );
}

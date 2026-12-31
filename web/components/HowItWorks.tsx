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

/** Home: four cards, each picture animates while its card is hovered or focused (styles in landing.css). */
export default function HowItWorks() {
  return (
    <section className="section how">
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
          <p>Facebook, lichess, chess.com or a book diagram. Keep all 64 squares in the picture.</p>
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
          <p>Paste with Ctrl+V or drop the file. Every square is read on our server.</p>
        </article>

        <article className="card card-create" tabIndex={0}>
          <div className="art" aria-hidden>
            {/* A queen is placed on the board, then the link is copied. */}
            <div className="fix">
              <Mini size={3} pieces={{ 2: 'bK', 4: 'wQ', 6: 'wK' }} outline={4} />
              <div className="share-chip">
                <svg viewBox="0 0 24 24">
                  <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Link copied
              </div>
            </div>
          </div>
          <h3>Make a puzzle, share it</h3>
          <p>Set up any position on an empty board and send the link. Whoever opens it tries to solve it.</p>
        </article>

        <article className="card card-puzzles" tabIndex={0}>
          <div className="art" aria-hidden>
            {/* The five levels, Pawn to Queen; they hop one after another. */}
            <div className="level-hops">
              {['wP', 'wN', 'wB', 'wR', 'wQ'].map((p, i) => (
                <span key={p} className={i < 2 ? 'done' : undefined} style={{ '--i': i } as React.CSSProperties}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/sets/cburnett/${p}.svg`} alt="" />
                </span>
              ))}
            </div>
          </div>
          <h3>Play puzzles</h3>
          <p>1,000 puzzles in five levels, from first mates to master. Free to play.</p>
        </article>
      </div>
    </section>
  );
}

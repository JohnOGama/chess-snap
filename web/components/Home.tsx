'use client';

import { Chess } from 'chess.js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useHistory, type PlayedGame } from '../lib/history';
import { LEVELS, nextPuzzle, unlocked, type Puzzle } from '../lib/puzzleLevels';
import { newGame } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import { useProgress, useSolved } from '../lib/useProgress';
import { FriendsCard, GamesCard } from './Friends';
import { HistoryRows } from './History';
import MiniBoard from './MiniBoard';
import Who from './Who';

const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** The position a past game ended in (its moves replayed from its start). */
function finalFen(g: PlayedGame): string {
  try {
    const chess = new Chess(g.fen);
    for (const m of g.moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return chess.fen();
  } catch {
    return g.fen;
  }
}

/** A puzzle as you will first see it: after the opponent's set-up move, from your side. */
function puzzleView(p: Puzzle): { fen: string; flip: boolean } {
  try {
    const chess = new Chess(p.fen);
    const m = p.moves.split(' ')[0];
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return { fen: chess.fen(), flip: chess.turn() === 'b' };
  } catch {
    return { fen: p.fen, flip: false };
  }
}

const RESULT = { win: 'Won', loss: 'Lost', draw: 'Draw' } as const;

/** Home: start a game in one click, then tiles for your next puzzle, your last game and the screenshot reader. */
export default function Home() {
  const router = useRouter();
  const { me } = useMe();
  const progress = useProgress();
  const solved = useSolved() ?? [];
  const games = useHistory();
  const [lists, setLists] = useState<Puzzle[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all(LEVELS.map((l) => fetch(`/puzzles/${l.key}.json`).then((r) => r.json()))).then(setLists, () => setLists([]));
  }, []);

  const user = me?.user;
  const name = user ? user.name || user.email.split('@')[0] : 'Guest';
  const streak = progress?.current ?? 0;

  // The highest open level and its first unsolved puzzle.
  const level = lists?.length ? LEVELS.reduce((top, _, i) => (unlocked(i, solved, lists) ? i : top), 0) : 0;
  const list = lists?.[level] ?? [];
  const next = list.length ? nextPuzzle(list, solved, -1) : null;
  const done = list.filter((p) => solved.includes(p.id)).length;
  const puzzle = next !== null ? puzzleView(list[next]) : null;

  const last = games.find((g) => g.kind !== 'puzzle');
  const screenshotsLeft = me && !me.pro ? me.limits.screenshot - Math.min(me.limits.screenshot, me.usage.screenshot) : null;

  // An online game link from the starting position; signed out, sign in first and come back.
  const playFriend = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await newGame();
      router.push(id ? `/game/${id}` : '/signin?next=/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the game.');
      setBusy(false);
    }
  };

  return (
    <div className="shell-page home">
      <header className="home-head">
        {user?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="home-photo" src={user.image} alt="" referrerPolicy="no-referrer" />
        ) : (
          <Who name={user ? name : null} className="home-photo" />
        )}
        <h1>{name}</h1>
        {me && !user && (
          <Link href="/signin?next=/home" className="pill light">
            Sign in
          </Link>
        )}
        <span className={`home-streak${streak ? ' hot' : ''}`} title="Days in a row with a finished game or puzzle">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path fill="currentColor" d="M12 2c1 3.5-1.5 5-1.5 8 0 1.4 1 2.5 2.2 2.5 1.6 0 2.3-1.4 2-3.3C17.4 11 19 13.4 19 16a7 7 0 0 1-14 0c0-4.6 4.5-7 7-14z" />
          </svg>
          {streak} {streak === 1 ? 'day' : 'days'}
        </span>
      </header>

      <div className="home-top">
        <section className="home-play">
          <h2>Play</h2>
          <Link href="/play?vs=computer" className="game-button gold big">
            Play the computer
          </Link>
          <p className="home-play-note">Four strengths, from casual to best. Always free.</p>
          <button className="game-button" disabled={busy} onClick={playFriend}>
            <span className="home-icon pair" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/wP.svg" alt="" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/bP.svg" alt="" />
            </span>
            Play a friend
          </button>
          <Link href="/play" className="game-button">
            <span className="home-icon" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/wN.svg" alt="" />
            </span>
            Set up a position
          </Link>
          {error && <p className="error" role="alert">{error}</p>}
        </section>

        <section className="home-tile tile-puzzle">
          <MiniBoard fen={puzzle?.fen ?? EMPTY} flip={puzzle?.flip} />
          <div className="tile-info">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/sets/cburnett/${LEVELS[level].piece}.svg`} alt="" />
            <span>
              <b>{LEVELS[level].name} puzzles</b>
              <span className="tile-bar" role="img" aria-label={`${done} of ${list.length || 200} solved`}>
                <i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
              </span>
            </span>
          </div>
          <Link href={next !== null ? `/puzzles?level=${level}&next=1` : '/puzzles'} className="game-button">
            {next !== null ? 'Next puzzle' : 'Puzzle trail'}
          </Link>
        </section>

        <section className="home-tile tile-last">
          <MiniBoard fen={last ? finalFen(last) : START} flip={last?.you === 'b'} />
          <div className="tile-info">
            {last ? (
              <span>
                <b>vs {last.against}</b>
                <span className={`tile-result ${last.result}`}>
                  {RESULT[last.result]} · {last.reason}
                </span>
              </span>
            ) : (
              <span>
                <b>No games yet</b>
                <span className="tile-result">Your last game shows here</span>
              </span>
            )}
          </div>
          <Link href={last ? `/profile?game=${last.id}` : '/play?vs=computer'} className="game-button">
            {last ? 'Review game' : 'Play a game'}
          </Link>
        </section>

        <section className="home-tile tile-snap">
          <div className="snap-board">
            <MiniBoard fen={EMPTY} />
            <svg viewBox="0 0 24 24" aria-hidden>
              <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M4 8h3l1.5-2.5h7L17 8h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </div>
          <div className="tile-info">
            <span>
              <b>Snap a board</b>
              <span className="tile-result">
                {screenshotsLeft === null ? 'Unlimited screenshots' : `${screenshotsLeft} of ${me!.limits.screenshot} free screenshots left today`}
              </span>
            </span>
          </div>
          <Link href="/play" className="game-button">
            Upload
          </Link>
        </section>
      </div>

      <div className="home-grid">
        <div>
          {user && <GamesCard />}
          {games.length > 0 && (
            <section className="card recent-card">
              <h2>
                Recent games <span className="count">{games.length}</span>
              </h2>
              <HistoryRows games={games.slice(0, 5)} date />
              {games.length > 5 && (
                <Link href="/profile?tab=games" className="pill light">
                  See all games
                </Link>
              )}
            </section>
          )}
        </div>
        <div>
          <FriendsCard onMore={() => router.push('/profile?tab=friends')} />
        </div>
      </div>
    </div>
  );
}

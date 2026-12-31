'use client';

import AppShell from './AppShell';
import BackButton from './BackButton';
import { useCallback, useEffect, useState } from 'react';
import { useMe, type Plan } from '../lib/useMe';
import Link from 'next/link';
import { fromGrid, problemWith, START, toFen, type Pieces, type Turn } from '../lib/position';
import Cropper from './Cropper';
import Editor from './Editor';
import PillIcon from './PillIcon';
import Game from './Game';
import AccountMenu from './AccountMenu';
import FooterLinks from './FooterLinks';
import HowItWorks from './HowItWorks';
import '../app/landing.css';
import SoundToggle from './SoundToggle';
import { SITE, UNLOCK } from '../lib/site';
import { useStats } from '../lib/useProgress';
import LimitCard from './LimitCard';
import Uploader from './Uploader';

export default function ChessSnap() {
  const [image, setImage] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Pieces | null>(null);
  const [turn, setTurn] = useState<Turn>('w');
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  // The editor was opened with Create a puzzle (an empty board), not from a screenshot.
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ limit: number; resetsAt: string; plan?: Plan } | null>(null);
  const { me, refresh } = useMe();
  const stats = useStats();

  const read = useCallback(async (file: Blob, keepPreview = false) => {
    setBusy(true);
    setError(null);
    setLimit(null);
    setPieces(null);
    setPlaying(null);
    setCreating(false);
    if (!keepPreview) {
      setImage((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(file);
      });
    }
    try {
      const body = new FormData();
      body.append('image', file);
      const response = await fetch('/api/recognize', { method: 'POST', body });
      const data = await response.json().catch(() => null);
      if (response.status === 402 && data?.code === 'limit') {
        setLimit({ limit: data.limit, resetsAt: data.resetsAt, plan: data.plan });
        return;
      }
      if (!response.ok || !data) {
        throw new Error(data?.message ?? 'Could not reach the API. Is it running on port 3001?');
      }
      const found = fromGrid(data.grid);
      const side: Turn = data.turnGuess ?? 'w';
      setPieces(found);
      setTurn(side);
      setUncertain(data.uncertain);
      // A clean read goes straight to the board; unsure squares or an impossible position open the editor first.
      if (!data.uncertain.length && !problemWith(found, side)) setPlaying(toFen(found, side));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
      refresh();
    }
  }, [refresh]);

  /** Back to the start of the app: upload box and examples. */
  const startOver = () => {
    setImage((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setPieces(null);
    setUncertain([]);
    setError(null);
    setLimit(null);
    setCreating(false);
  };
  // Ctrl+V anywhere in the app reads the pasted image.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file && !busy) read(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [read, busy]);

  // Home (no position yet) has no Back: a failed read offers its own way out.
  const onBack = playing ? () => setPlaying(null) : pieces ? startOver : undefined;
  // Start from an empty board to make a puzzle to share.
  const createPuzzle = () => {
    startOver();
    setPieces({});
    setTurn('w');
    setCreating(true);
  };
  // vs Computer from the starting position, straight to the game (Edit there opens the editor).
  const playComputer = () => {
    startOver();
    setPieces({ ...START });
    setTurn('w');
    setPlaying(toFen(START, 'w'));
  };

  // Signed in, Snap is an app page: the top bar stays and the landing parts (nav, How it works, footer) go.
  const app = !!me?.user;

  return (
    <AppShell bar={!!pieces || app}>
      {onBack && (
        <div className="stage-top">
          <BackButton onBack={onBack} />
        </div>
      )}

      {!pieces && (
        <div className={app ? 'home app-home' : 'home'}>
          {!app && (
          <nav className="home-nav">
            <Link href="/" className="brand">
              <span className="mark" aria-hidden>♞</span>
              Chess Snap
            </Link>
            <span className="nav-links">
              <Link href="/puzzles">Puzzles</Link>
              <SoundToggle />
              <AccountMenu />
            </span>
          </nav>
          )}

          <div className="home-board">
            {error && image ? (
              <Cropper key={image} src={image} onCrop={(file) => read(file, true)} />
            ) : (
              <Uploader busy={busy} onImage={read} />
            )}
          </div>
          <div className="home-bar">
            {limit && <LimitCard limit={limit.limit} resetsAt={limit.resetsAt} plan={limit.plan} />}
          </div>
          {error && (
            <div className="home-error" role="alert">
              <p className="error">{error}</p>
              {image && <p className="muted small">Draw a box around the board to read it again.</p>}
              <button className="pill light" onClick={startOver}>Pick another screenshot</button>
            </div>
          )}

          <p className="home-copy">
            <b>Saw a chess puzzle? Snap it.</b> Drop or paste a screenshot and see the winning moves in seconds.
          </p>

          <div className="actions">
            <label className="pill dark">
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) read(file);
                  e.target.value = '';
                }}
              />
              Upload a screenshot <span className="chip">Free</span>
            </label>
            <button className="pill light" disabled={busy} onClick={playComputer}>
              <PillIcon name="computer" />
              vs Computer
            </button>
            <Link href="/puzzles" className="pill light">
              <PillIcon name="puzzles" />
              Play puzzles
            </Link>
            <button className="pill light" disabled={busy} onClick={createPuzzle}>
              <PillIcon name="create" />
              Create a puzzle
            </button>
          </div>
          {/* Shown from 100 on: a small number would hurt more than help. */}
          {stats && stats.screenshots >= 100 && (
            <p className="home-count">
              <b>{stats.screenshots.toLocaleString('en-US')}</b> screenshots snapped so far
            </p>
          )}
          {me?.plan === 'free' && (
            <p className="home-save">
              Your free trial has ended: {me.limits.screenshot} screenshots and {me.limits.puzzle} puzzles a day. <Link href="/pricing">Unlock for {UNLOCK.price}</Link>
            </p>
          )}
          {me && !me.user && (
            <p className="home-save">
              No account needed. Sign in if you want to save your progress. <Link href="/signin?next=/">Sign in</Link>
            </p>
          )}

          {!app && <HowItWorks />}

          {!app && (
          <footer className="home-foot">
            <FooterLinks />
            {SITE.support && (
              <p>
                Chess Snap is free. If it helps you, you can <a href={SITE.support} target="_blank" rel="noreferrer">support it</a>.
              </p>
            )}
            <small>Computer moves by Stockfish (GPLv3). Puzzles from the Lichess puzzle database (CC0).</small>
          </footer>
          )}
        </div>
      )}

      {pieces && !playing && (
        <Editor
          pieces={pieces}
          turn={turn}
          uncertain={uncertain}
          onTurn={setTurn}
          onChange={(next) => {
            setPieces(next);
            setUncertain([]);
          }}
          onPlay={() => setPlaying(toFen(pieces, turn))}
          create={creating}
          onClose={creating ? startOver : undefined}
        />
      )}
      {playing && <Game key={playing} fen={playing} onEdit={() => setPlaying(null)} />}

      {pieces && image && (
        <details>
          <summary>Show my screenshot</summary>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="preview" src={image} alt="Uploaded screenshot" />
        </details>
      )}
    </AppShell>
  );
}


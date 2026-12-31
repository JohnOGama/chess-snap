'use client';

import AppShell from './AppShell';
import BackButton from './BackButton';
import { useCallback, useEffect, useState } from 'react';
import { useMe } from '../lib/useMe';
import { fromGrid, START, toFen, type Pieces, type Turn } from '../lib/position';
import Cropper from './Cropper';
import Editor from './Editor';
import Game from './Game';
import Guide from './Guide';
import LimitCard from './LimitCard';
import ReadsLeft from './ReadsLeft';
import Uploader from './Uploader';

export default function ChessSnap({ vsComputer = false }: { vsComputer?: boolean }) {
  const [image, setImage] = useState<string | null>(null);
  const [pieces, setPieces] = useState<Pieces | null>(vsComputer ? { ...START } : null);
  const [turn, setTurn] = useState<Turn>('w');
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(vsComputer ? toFen(START, 'w') : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ limit: number; resetsAt: string } | null>(null);
  const { me, refresh } = useMe();

  const read = useCallback(async (file: Blob, keepPreview = false) => {
    setBusy(true);
    setError(null);
    setLimit(null);
    setPieces(null);
    setPlaying(null);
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
        setLimit({ limit: data.limit, resetsAt: data.resetsAt });
        return;
      }
      if (!response.ok || !data) {
        throw new Error(data?.message ?? 'Could not reach the API. Is it running on port 3001?');
      }
      setPieces(fromGrid(data.grid));
      setTurn(data.turnGuess ?? 'w');
      setUncertain(data.uncertain);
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

  const onBack = playing ? () => setPlaying(null) : pieces || error || limit || image ? startOver : undefined;

  return (
    <AppShell banner>
      <div className="stage-top">
        <BackButton onBack={onBack} />
        {!pieces && me && !limit && <ReadsLeft me={me} />}
      </div>

      {!pieces && (
        <div className="layout">
          <div className="board">
            {error && image ? (
              <Cropper key={image} src={image} onCrop={(file) => read(file, true)} />
            ) : (
              <Uploader busy={busy} onImage={read} />
            )}
          </div>
          <aside>
            <header className="panel-head">
              <h2>New position</h2>
              <p>Drop a screenshot on the board, paste one with Ctrl+V, start a game, or set the pieces up yourself.</p>
            </header>
            {limit && <LimitCard limit={limit.limit} resetsAt={limit.resetsAt} signedIn={!!me?.user} />}
            {error && <p className="error" role="alert">{error}</p>}
            <Guide
              disabled={busy}
              onNewBoard={(start) => {
                startOver();
                setPieces(start);
                setTurn('w');
              }}
              onPlayComputer={() => {
                startOver();
                setPieces({ ...START });
                setTurn('w');
                setPlaying(toFen(START, 'w'));
              }}
            />
          </aside>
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

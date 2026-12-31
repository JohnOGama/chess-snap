'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { LEVELS, nextPuzzle, UNLOCK_AFTER, unlocked, type Puzzle } from '../lib/puzzleLevels';
import { startPuzzle, useSolved } from '../lib/useProgress';
import { useUnlockAll } from '../lib/debug';
import { useMe } from '../lib/useMe';
import LimitCard from './LimitCard';
import PuzzleBoard from './PuzzleBoard';
import PuzzlePath from './PuzzlePath';
import TrailLoading from './TrailLoading';

// The 3D trail loads three.js, so it is fetched only here, and only in the browser.
const PuzzleWorld = dynamic(() => import('./PuzzleWorld'), { ssr: false, loading: () => <TrailLoading /> });

/** Puzzles page: five levels from Pawn to Queen, each opened by solving 10 in the one before. */
export default function Puzzles({ level: firstLevel = 0, startNext = false }: { level?: number; startNext?: boolean }) {
  const [lists, setLists] = useState<Puzzle[][] | null>(null);
  const [level, setLevel] = useState(firstLevel);
  const [current, setCurrent] = useState<number | null>(null);
  const [limit, setLimit] = useState<{ limit: number; resetsAt: string } | null>(null);
  const solved = useSolved() ?? [];
  const { me, refresh } = useMe();
  const [allOpen] = useUnlockAll();
  // WebGL draws the 3D trail; without it the flat trail is shown. Unknown until mounted.
  const [webgl, setWebgl] = useState<boolean | null>(null);
  useEffect(() => setWebgl(!!document.createElement('canvas').getContext('webgl2')), []);

  useEffect(() => {
    Promise.all(LEVELS.map((l) => fetch(`/puzzles/${l.key}.json`).then((r) => r.json()))).then(setLists);
  }, []);

  const done = (i: number) => (lists?.[i] ?? []).filter((p) => solved.includes(p.id)).length;
  const list = lists?.[level] ?? [];
  const upNext = lists ? nextPuzzle(list, solved, current ?? -1) : null;

  const start = async (index: number | null) => {
    if (index === null) return;
    const refused = await startPuzzle();
    refresh();
    if (refused) {
      setLimit(refused);
      setCurrent(null);
      return;
    }
    setLimit(null);
    setCurrent(index);
  };

  // From Home: start the open level's next puzzle once the lists are in (a locked level opens on the trail).
  const [autoStart, setAutoStart] = useState(startNext);
  useEffect(() => {
    if (!autoStart || !lists) return;
    setAutoStart(false);
    // A refresh shows the trail, not another started puzzle (each start counts toward the free ones).
    window.history.replaceState(null, '', '/puzzles');
    if (allOpen || unlocked(level, solved, lists)) start(upNext);
  });

  const levels = (
    <div className="level-strip" role="group" aria-label="Levels">
      {LEVELS.map((l, i) => {
        const open = allOpen || unlocked(i, solved, lists ?? []);
        const total = lists?.[i]?.length ?? 0;
        const pct = total ? (done(i) / total) * 100 : 0;
        return (
          <button
            key={l.key}
            disabled={!open}
            aria-pressed={level === i}
            title={open ? `${l.name}: ${l.blurb}. ${done(i)} of ${total} solved.` : `Solve ${UNLOCK_AFTER} ${LEVELS[i - 1].name} puzzles to open`}
            onClick={() => {
              setLevel(i);
              setCurrent(null);
              setLimit(null);
            }}
          >
            <span className="token" style={{ '--p': pct } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/sets/cburnett/${l.piece}.svg`} alt="" />
              {done(i) >= UNLOCK_AFTER && <span className="passed" aria-label="Passed">✓</span>}
            </span>
            <span className="token-name">{l.name}</span>
          </button>
        );
      })}
    </div>
  );

  const l = LEVELS[level];
  const levelInfo = (
    <>
      <h3 className="panel-label">Level</h3>
      {levels}
      <div className="level-done">
        <span>
          <b>{l.name}</b> · {l.min}–{l.max}
        </span>
        <span>
          <b>{done(level)}</b> of {list.length || 200} completed
        </span>
      </div>
      <span className="level-progress big">
        <i style={{ width: `${list.length ? (done(level) / list.length) * 100 : 0}%` }} />
      </span>
      <p className="level-line">{l.blurb}.</p>
    </>
  );
  const left = me && !me.pro ? Math.max(0, me.limits.puzzle - me.usage.puzzle) : null;
  const leftLine = left !== null && <p className="reads">{left} of {me!.limits.puzzle} free puzzles left today.</p>;
  const limitCard = limit && (
    <LimitCard limit={limit.limit} resetsAt={limit.resetsAt} signedIn={!!me?.user} what="puzzles" />
  );

  if (current !== null && list[current]) {
    return (
      <PuzzleBoard
        key={list[current].id}
        puzzle={list[current]}
        nextLabel="Next puzzle"
        onNext={() => start(upNext)}
        onBack={() => setCurrent(null)}
        footer={leftLine}
      >
        {limitCard}
        {levelInfo}
      </PuzzleBoard>
    );
  }

  return (
    <div className="layout">
      <div className="board path-board">
        {webgl && list.length > 0 ? (
          <PuzzleWorld
            key={`${l.key}-${solved.length}`}
            list={list}
            solved={solved}
            next={upNext}
            piece={l.piece}
            disabled={!!limit}
            onPick={(i) => start(i)}
          >
            {upNext === null && <p className="path-done">Every {l.name} puzzle is solved.</p>}
          </PuzzleWorld>
        ) : webgl === false && lists ? (
          <PuzzlePath list={list} solved={solved} next={upNext} piece={l.piece} disabled={!!limit} onPick={(i) => start(i)} />
        ) : (
          <TrailLoading piece={l.piece} />
        )}
        {webgl === false && lists && upNext === null && <p className="path-done">Every {l.name} puzzle is solved.</p>}
      </div>
      <aside>
        <header className="panel-head">
          <h2>Puzzles</h2>
          <p>Pick a tile on the trail to play it. Solve 10 in a level to open the next one.</p>
        </header>
        {limitCard}
        {levelInfo}
        {leftLine && <div className="panel-foot">{leftLine}</div>}
      </aside>
    </div>
  );
}

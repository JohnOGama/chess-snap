'use client';

import Link from 'next/link';
import AccountMenu from '../../components/AccountMenu';
import BackButton from '../../components/BackButton';
import { SOUNDS } from '../../lib/soundList';

export default function SoundsPage() {
  return (
    <>
      <main className="app sounds">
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
          <b>Sound effects.</b> All of them are generated in the browser, so there are no audio files. Turn sound on
          if you muted it on the home page.
        </p>
        {['Moves', 'Events'].map((group) => (
          <section key={group}>
            <h2>{group}</h2>
            <div className="sound-list">
              {SOUNDS.filter((s) => s.group === group).map((s) => (
                <button key={s.name} onClick={s.play}>
                  <span className="play" aria-hidden>▶</span>
                  <span>
                    <b>{s.name}</b>
                    <br />
                    <span className="note">{s.what}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}

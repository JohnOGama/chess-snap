'use client';

import { useState } from 'react';

/** The empty board is the drop target: the screenshot lands where its position will appear. */
export default function Uploader({ onImage, busy }: { onImage: (file: Blob) => void; busy: boolean }) {
  const [over, setOver] = useState(false);

  return (
    <label
      className={`stage${over ? ' over' : ''}${busy ? ' busy' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onImage(file);
      }}
    >
      <input
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImage(file);
          e.target.value = '';
        }}
      />
      <span className="stage-card" aria-live="polite">
        {busy ? (
          <>
            <b>Reading the board…</b>
            <span>Finding the squares and pieces</span>
          </>
        ) : over ? (
          <b>Drop to read the board</b>
        ) : (
          <>
            <strong>Upload a screenshot</strong>
            <span>or drop it on the board, or paste with Ctrl+V</span>
          </>
        )}
      </span>
    </label>
  );
}

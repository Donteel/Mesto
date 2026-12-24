"use client";

import Image from "next/image";
import { useRef, useState, type CSSProperties } from "react";

// The how-to video on /masters. Nothing from YouTube loads until the visitor
// presses play: before that it is our own poster, then a youtube-nocookie
// player starts in place. Wide screens show a card in the hero; phones show a
// small row that opens the player over the page.
// Each language has its own video and poster (set in landing messages).
type Copy = {
  id: string;
  poster: string;
  thumb: string;
  playAt: readonly [string, string];
  caption: string;
  title: string;
  note: string;
  rowLabel: string;
  rowTitle: string;
  play: string;
  close: string;
  frameTitle: string;
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z" />
    </svg>
  );
}

function Player({ id, title }: { id: string; title: string }) {
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

export function HowToVideo({
  copy,
  mode,
}: {
  copy: Copy;
  /** card: hero column on wide screens; row: under the button on phones. */
  mode: "card" | "row";
}) {
  const [playing, setPlaying] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const openSheet = () => {
    setSheetOpen(true);
    dialog.current?.showModal();
  };
  const closeSheet = () => dialog.current?.close();
  const playSpot = {
    "--play-x": copy.playAt[0],
    "--play-y": copy.playAt[1],
  } as CSSProperties;

  if (mode === "card") {
    return (
      <figure className="howto-card">
        <figcaption className="howto-caption">{copy.caption}</figcaption>
        <div className="howto-screen">
          {playing ? (
            <Player id={copy.id} title={copy.frameTitle} />
          ) : (
            <button
              type="button"
              className="howto-poster"
              style={playSpot}
              aria-label={copy.play}
              onClick={() => setPlaying(true)}
            >
              <Image
                src={copy.poster}
                alt=""
                fill
                unoptimized
                // Hidden on phones, so it stays lazy; on a computer it is the
                // largest thing on the first screen.
                fetchPriority="high"
                sizes="(min-width: 900px) 40vw, 100vw"
                className="object-cover"
              />
              <span className="howto-play">
                <PlayIcon />
              </span>
            </button>
          )}
        </div>
        <div className="howto-foot">
          <span>
            <strong>{copy.title}</strong>
            <small>{copy.note}</small>
          </span>
          <a
            href={`https://youtu.be/${copy.id}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            YouTube <span aria-hidden="true">↗</span>
          </a>
        </div>
      </figure>
    );
  }

  return (
    <>
      <button type="button" className="howto-row" onClick={openSheet}>
        <span className="howto-thumb" aria-hidden="true" style={playSpot}>
          <Image
            src={copy.thumb}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
          <span className="howto-play">
            <PlayIcon />
          </span>
        </span>
        <span className="howto-row-text">
          <small>{copy.rowLabel}</small>
          <strong>{copy.rowTitle}</strong>
        </span>
      </button>

      <dialog
        ref={dialog}
        className="howto-sheet"
        aria-label={copy.frameTitle}
        onClose={() => setSheetOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeSheet();
        }}
      >
        <button
          type="button"
          className="howto-close"
          aria-label={copy.close}
          onClick={closeSheet}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="howto-screen">
          {sheetOpen && <Player id={copy.id} title={copy.frameTitle} />}
        </div>
      </dialog>
    </>
  );
}

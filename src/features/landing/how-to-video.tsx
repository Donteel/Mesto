"use client";

import Image from "next/image";
import { useRef, useState } from "react";

// The how-to video on /masters. Nothing from YouTube loads until the visitor
// presses play: before that it is our own poster, then a youtube-nocookie
// player starts in place. Wide screens show a card in the hero; phones show a
// small row that opens the player over the page.
const VIDEO_ID = "75SOKzs7zYo";
const WATCH_URL = `https://youtu.be/${VIDEO_ID}`;
const EMBED_URL = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&playsinline=1`;
const POSTER = "/masters/how-to-video.webp";
const THUMB = "/masters/how-to-video-640.webp";

type Copy = {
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

function Player({ title }: { title: string }) {
  return (
    <iframe
      src={EMBED_URL}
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

  if (mode === "card") {
    return (
      <figure className="howto-card">
        <figcaption className="howto-caption">{copy.caption}</figcaption>
        <div className="howto-screen">
          {playing ? (
            <Player title={copy.frameTitle} />
          ) : (
            <button
              type="button"
              className="howto-poster"
              aria-label={copy.play}
              onClick={() => setPlaying(true)}
            >
              <Image
                src={POSTER}
                alt=""
                fill
                unoptimized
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
          <a href={WATCH_URL} target="_blank" rel="noopener noreferrer">
            YouTube <span aria-hidden="true">↗</span>
          </a>
        </div>
      </figure>
    );
  }

  return (
    <>
      <button type="button" className="howto-row" onClick={openSheet}>
        <span className="howto-thumb" aria-hidden="true">
          <Image src={THUMB} alt="" fill unoptimized className="object-cover" />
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
          {sheetOpen && <Player title={copy.frameTitle} />}
        </div>
      </dialog>
    </>
  );
}

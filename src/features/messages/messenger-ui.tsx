"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { chatInitials } from "./presentation";
import styles from "./messenger.module.css";

function AvatarPicture({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    chatInitials(label)
  ) : (
    <Image
      src={src}
      alt=""
      fill
      sizes="48px"
      unoptimized
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export function ChatAvatar({
  label,
  assetId,
  src,
}: {
  label: string;
  assetId?: string | null;
  src?: string | null;
}) {
  return (
    <span className={styles.avatar} aria-hidden="true" data-chat-avatar="">
      {src || assetId ? (
        <AvatarPicture
          key={src ?? assetId}
          src={src ?? `/api/public-images/${assetId}`}
          label={label}
        />
      ) : (
        chatInitials(label)
      )}
    </span>
  );
}

export function ChatIcon({
  name,
}: {
  name:
    | "back"
    | "search"
    | "send"
    | "more"
    | "chat"
    | "down"
    | "check"
    | "read"
    | "close"
    | "settings";
}) {
  const paths: Record<typeof name, ReactNode> = {
    back: <path d="m14 6-6 6 6 6M8 12h12" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4 4" />
      </>
    ),
    send: (
      <>
        <path d="m21 3-7 18-4-7-7-4L21 3ZM10 14 21 3" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    chat: (
      <path d="M20 11.5a8 8 0 0 1-8 8H4l-2 2v-10a9 9 0 0 1 18 0ZM7 9h8M7 13h5" />
    ),
    down: <path d="m6 9 6 6 6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    read: (
      <>
        <path d="m2 12 4 4L16 6M10 14l2 2L22 6" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    settings: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

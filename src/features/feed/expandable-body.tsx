"use client";

import { useState } from "react";

/** Post text cut to a preview that opens in place on "read more". */
export function ExpandableBody({
  short,
  full,
  lang,
  label,
}: {
  short: string;
  full: string;
  lang: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="feed-body" dir="auto" lang={lang}>
        {open ? full : short}
      </p>
      {!open && (
        <button
          type="button"
          className="feed-read-more"
          onClick={() => setOpen(true)}
        >
          {label}
        </button>
      )}
    </>
  );
}

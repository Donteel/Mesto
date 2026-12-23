"use client";

import { useId } from "react";
import { useMenu } from "@/components/ui/use-menu";

export type DotsMenuItem = {
  label: string;
  danger?: boolean;
  onSelect: () => void;
};

/** A "⋯" button with a short list of actions. */
export function DotsMenu({
  label,
  items,
}: {
  label: string;
  items: DotsMenuItem[];
}) {
  const { open, setOpen, root, button, onKeyDown } = useMenu();
  const listId = useId();

  return (
    <div className="photo-menu" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className="photo-menu-button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div className="photo-menu-list" role="menu" id={listId}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              data-danger={item.danger ? "" : undefined}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

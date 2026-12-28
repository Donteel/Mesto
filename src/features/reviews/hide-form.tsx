"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Hiding a review needs a reason; the rest of the staff sees it later. */
export function HideReviewForm({
  action,
  id,
  label,
  placeholder,
  failed,
}: {
  action: (form: FormData) => Promise<boolean>;
  id: string;
  label: string;
  placeholder: string;
  failed: string;
}) {
  const [error, setError] = useState(false);
  return (
    <form
      action={async (form) => {
        setError(!(await action(form)));
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value="hide" />
      <input
        name="reason"
        required
        minLength={3}
        maxLength={300}
        dir="auto"
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-9 w-56 max-w-full rounded-md border border-border bg-background px-3 text-base sm:text-sm"
      />
      <Button type="submit" size="sm" variant="outline">
        {label}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {failed}
        </span>
      )}
    </form>
  );
}

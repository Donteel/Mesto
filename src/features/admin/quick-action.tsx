"use client";
import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";

type State = { ok: boolean | null; count: number };

/**
 * A one-button admin action: asks first when `confirm` is given, shows a short
 * notice when it worked and an error line when it did not.
 */
export function QuickAction({
  action,
  fields,
  label,
  variant = "outline",
  confirm,
  done,
  failed,
}: {
  action: (form: FormData) => Promise<boolean | void>;
  fields: Record<string, string>;
  label: ReactNode;
  variant?: "default" | "outline";
  confirm?: string;
  done: string;
  failed: string;
}) {
  const [state, run, pending] = useActionState<State, FormData>(
    async (previous, form) => {
      try {
        const result = await action(form);
        return { ok: result !== false, count: previous.count + 1 };
      } catch (error) {
        // Redirects and other framework signals must keep travelling.
        if (
          error &&
          typeof error === "object" &&
          "digest" in error &&
          String((error as { digest: unknown }).digest).startsWith("NEXT_")
        )
          throw error;
        return { ok: false, count: previous.count + 1 };
      }
    },
    { ok: null, count: 0 },
  );
  return (
    <form
      action={run}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
      className="inline-flex flex-col gap-1"
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" size="sm" variant={variant} disabled={pending}>
        {label}
      </Button>
      {state.ok === false && (
        <span role="alert" className="text-xs text-danger">
          {failed}
        </span>
      )}
      <SaveToast message={state.ok ? done : null} trigger={state.count} />
    </form>
  );
}

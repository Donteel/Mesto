"use client";
import type { Locale } from "@/i18n/config";
import { unlinkReferralAccount } from "./actions";
import { referralMessages } from "./messages";

export function UnlinkButton({
  locale,
  linkId,
  userId,
}: {
  locale: Locale;
  linkId: string;
  userId: string;
}) {
  const t = referralMessages[locale];
  return (
    <form
      action={unlinkReferralAccount.bind(null, locale)}
      onSubmit={(event) => {
        if (!window.confirm(t.unlinkConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="linkId" value={linkId} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" className="text-sm text-danger underline">
        {t.unlink}
      </button>
    </form>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Badge, type BadgeVariant } from "@astryxdesign/core/Badge";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Pagination } from "@astryxdesign/core/Pagination";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import type { Locale } from "@/i18n/config";
import {
  createProfileForAccount,
  moderateProfile,
  setAccountBan,
  setStaffRole,
} from "./actions";
import type { AdminUserRow } from "./data";
import { adminMessages } from "./messages";
import {
  ADMIN_PAGE_SIZE,
  userStatuses,
  type CreateProfileState,
  type ModerationState,
  type UserStatus,
} from "./schema";

const badgeVariant: Record<AdminUserRow["status"], BadgeVariant> = {
  without_profile: "neutral",
  draft: "warning",
  published: "success",
  blocked: "error",
};

type Filters = { q: string; status: UserStatus; page: number };

/** What the signed-in staff member may do in this list. */
export type Viewer = {
  id: string;
  canEdit: boolean;
  canBan: boolean;
  canGrant: boolean;
};

const roleChoices = ["none", "moderator", "editor", "admin"] as const;
type RoleChoice = (typeof roleChoices)[number];

export function usersHref(locale: Locale, filters: Partial<Filters>) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.status && filters.status !== "all")
    query.set("status", filters.status);
  if (filters.page && filters.page > 1) query.set("page", String(filters.page));
  const tail = query.toString();
  return `/${locale}/admin/profiles${tail ? `?${tail}` : ""}`;
}

/** Status tabs with counts. Each tab is a link, so it works before scripts load. */
export function UserTabs({
  locale,
  filters,
  totals,
}: {
  locale: Locale;
  filters: Filters;
  totals: Record<UserStatus, number>;
}) {
  const t = adminMessages[locale];
  const number = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU");
  return (
    <TabList
      value={filters.status}
      onChange={() => {}}
      hasDivider
      aria-label={t.tabs}
    >
      {userStatuses.map((status) => (
        <Tab
          key={status}
          value={status}
          label={t.status[status]}
          href={usersHref(locale, { q: filters.q, status })}
          endContent={
            <span className="admin-tab-count">
              {number.format(totals[status])}
            </span>
          }
        />
      ))}
    </TabList>
  );
}

export function UserList({
  locale,
  rows,
  filters,
  count,
  viewer,
}: {
  locale: Locale;
  rows: AdminUserRow[];
  filters: Filters;
  count: number;
  viewer: Viewer;
}) {
  const t = adminMessages[locale];
  const tag = locale === "he" ? "he-IL" : "ru-RU";
  const date = new Intl.DateTimeFormat(tag, {
    dateStyle: "medium",
    timeZone: "Asia/Jerusalem",
  });
  // Lives here, not in the row: after a block or unblock the row can leave
  // the current tab, and the notice must outlive it.
  const [notice, setNotice] = useState<{ text: string; at: number } | null>(
    null,
  );
  const onNotice = (text: string) => setNotice({ text, at: Date.now() });
  const toast = <SaveToast message={notice?.text} trigger={notice?.at} />;
  if (!rows.length)
    return (
      <div className="rounded-2xl border border-dashed border-border p-8">
        <EmptyState title={t.empty} description={t.emptyHint} isCompact />
        {toast}
      </div>
    );
  return (
    <div className="space-y-4">
      {toast}
      <ul className="admin-users" role="list">
        {rows.map((row) => (
          <li key={row.user_id}>
            <UserRow
              locale={locale}
              row={row}
              date={date}
              viewer={viewer}
              onNotice={onNotice}
            />
          </li>
        ))}
      </ul>
      {count > ADMIN_PAGE_SIZE && (
        <nav aria-label={t.pagination} className="flex justify-center">
          <Pagination
            page={filters.page}
            onChange={() => {}}
            totalItems={count}
            pageSize={ADMIN_PAGE_SIZE}
            getPageHref={(page) => usersHref(locale, { ...filters, page })}
          />
        </nav>
      )}
    </div>
  );
}

function UserRow({
  locale,
  row,
  date,
  viewer,
  onNotice,
}: {
  locale: Locale;
  row: AdminUserRow;
  date: Intl.DateTimeFormat;
  viewer: Viewer;
  onNotice: (text: string) => void;
}) {
  const t = adminMessages[locale];
  const name = row.profile_name || row.account_name;
  const initial = (name || row.email || "?").trim().charAt(0).toUpperCase();
  return (
    <article className="admin-user surface-card">
      <span aria-hidden="true" className="admin-user-avatar">
        {initial}
      </span>
      <div className="admin-user-main">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            dir="auto"
            className="min-w-0 break-words text-base font-semibold"
          >
            {name || t.noName}
          </h2>
          <Badge
            variant={badgeVariant[row.status]}
            label={t.badge[row.status]}
          />
          {row.role && <Badge variant="info" label={t.role[row.role]} />}
          {row.banned && <Badge variant="error" label={t.banned} />}
        </div>
        <p
          dir="ltr"
          className="flex flex-wrap gap-x-2 text-start text-sm text-foreground/75"
        >
          <span className="min-w-0 break-all">{row.email}</span>
          {row.slug && (
            <span className="min-w-0 break-all text-foreground/60">
              /p/{row.slug}
            </span>
          )}
        </p>
        <p className="text-xs text-foreground/65">
          {t.registered}: {date.format(new Date(row.registered_at))}
          {" · "}
          {t.lastSeen}:{" "}
          {row.last_sign_in_at
            ? date.format(new Date(row.last_sign_in_at))
            : t.never}
        </p>
      </div>
      <div className="admin-user-actions">
        {row.profile_id ? (
          <ProfileActions
            locale={locale}
            row={row}
            canEdit={viewer.canEdit}
            onNotice={onNotice}
          />
        ) : (
          <>
            {!row.banned && viewer.canEdit && (
              <CreateAction locale={locale} userId={row.user_id} />
            )}
            {viewer.canBan && !row.role && (
              <BanAction locale={locale} row={row} onNotice={onNotice} />
            )}
          </>
        )}
        {viewer.canGrant && row.user_id !== viewer.id && (
          <RoleAction locale={locale} row={row} onNotice={onNotice} />
        )}
      </div>
    </article>
  );
}

function BanAction({
  locale,
  row,
  onNotice,
}: {
  locale: Locale;
  row: AdminUserRow;
  onNotice: (text: string) => void;
}) {
  const t = adminMessages[locale];
  const [failed, action, pending] = useActionState(
    async (_previous: boolean, form: FormData) => {
      const ok = await setAccountBan(locale, form);
      if (ok) onNotice(row.banned ? t.unbannedDone : t.bannedDone);
      return !ok;
    },
    false,
  );
  const [confirming, setConfirming] = useState(false);
  const submit = (ban: boolean) => {
    const form = new FormData();
    form.set("userId", row.user_id);
    form.set("ban", ban ? "1" : "0");
    startTransition(() => action(form));
  };
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        className={row.banned ? "" : "text-danger"}
        onClick={() => (row.banned ? submit(false) : setConfirming(true))}
      >
        {pending ? t.pending : row.banned ? t.unbanAccount : t.banAccount}
      </Button>
      <AlertDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={t.banTitle}
        description={t.banText}
        actionLabel={t.banAccount}
        cancelLabel={t.cancel}
        actionVariant="destructive"
        onAction={() => {
          setConfirming(false);
          submit(true);
        }}
      />
      {failed && (
        <p role="alert" className="w-full text-sm text-danger">
          {t.unavailable}
        </p>
      )}
    </>
  );
}

function CreateAction({ locale, userId }: { locale: Locale; userId: string }) {
  const t = adminMessages[locale];
  const [state, action, pending] = useActionState(
    createProfileForAccount.bind(null, locale),
    { status: "idle" } satisfies CreateProfileState,
  );
  return (
    <form action={action} className="contents">
      <input type="hidden" name="ownerId" value={userId} />
      <Button size="sm" disabled={pending}>
        {pending ? t.pending : t.create}
      </Button>
      {state.status === "error" && state.error && (
        <p role="alert" className="w-full text-sm text-danger">
          {t[state.error]}
        </p>
      )}
    </form>
  );
}

function ProfileActions({
  locale,
  row,
  canEdit,
  onNotice,
}: {
  locale: Locale;
  row: AdminUserRow;
  canEdit: boolean;
  onNotice: (text: string) => void;
}) {
  const t = adminMessages[locale];
  const [state, action, pending] = useActionState(
    async (previous: ModerationState, form: FormData) => {
      const next = await moderateProfile(locale, previous, form);
      if (next.status === "blocked") onNotice(t.blockedDone);
      if (next.status === "allowed") onNotice(t.allowed);
      return next;
    },
    { status: "idle" } satisfies ModerationState,
  );
  const [confirming, setConfirming] = useState(false);
  const blocked = row.status === "blocked";
  const submit = (intent: "block" | "allow") => {
    const form = new FormData();
    form.set("profileId", row.profile_id!);
    form.set("intent", intent);
    startTransition(() => action(form));
  };
  return (
    <>
      {canEdit && (
        <Button size="sm" variant="outline" asChild>
          <Link
            href={`/${locale}/admin/profiles/${row.profile_id}/edit`}
            prefetch={false}
          >
            {t.edit}
          </Link>
        </Button>
      )}
      {row.status === "published" && row.slug && (
        <Button size="sm" variant="ghost" asChild>
          <Link
            href={`/${locale}/p/${row.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            prefetch={false}
          >
            {t.open}
          </Link>
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        className={blocked ? "" : "text-danger"}
        onClick={() => (blocked ? submit("allow") : setConfirming(true))}
      >
        {pending ? t.pending : blocked ? t.allow : t.block}
      </Button>
      <AlertDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={t.blockTitle}
        description={t.blockText}
        actionLabel={t.block}
        cancelLabel={t.cancel}
        actionVariant="destructive"
        onAction={() => {
          setConfirming(false);
          submit("block");
        }}
      />
      {state.status === "error" && state.error && (
        <p role="alert" className="w-full text-sm text-danger">
          {t[state.error]}
        </p>
      )}
    </>
  );
}

/** Staff role of one account: a dialog with the four levels. */
function RoleAction({
  locale,
  row,
  onNotice,
}: {
  locale: Locale;
  row: AdminUserRow;
  onNotice: (text: string) => void;
}) {
  const t = adminMessages[locale];
  const current: RoleChoice = row.role ?? "none";
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<RoleChoice>(current);
  const [failed, action, pending] = useActionState(
    async (_previous: boolean, form: FormData) => {
      const ok = await setStaffRole(locale, form);
      if (ok) {
        setOpen(false);
        onNotice(t.roleSaved);
      }
      return !ok;
    },
    false,
  );
  const name = row.profile_name || row.account_name || row.email;
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setChoice(current);
          setOpen(true);
        }}
      >
        {t.access}
      </Button>
      <Dialog isOpen={open} onOpenChange={setOpen} purpose="form" width={460}>
        <DialogHeader
          title={t.accessTitle}
          subtitle={name}
          onOpenChange={setOpen}
        />
        <form
          className="mt-4 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData();
            form.set("userId", row.user_id);
            form.set("role", choice);
            startTransition(() => action(form));
          }}
        >
          <RadioList
            label={t.accessTitle}
            isLabelHidden
            value={choice}
            onChange={(value) => setChoice(value as RoleChoice)}
            isDisabled={pending}
          >
            {roleChoices.map((role) => (
              <RadioListItem
                key={role}
                value={role}
                label={t.role[role]}
                description={t.roleText[role]}
              />
            ))}
          </RadioList>
          {failed && (
            <p role="alert" className="text-sm text-danger">
              {t.unavailable}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              {t.cancel}
            </Button>
            <Button type="submit" disabled={pending || choice === current}>
              {pending ? t.pending : t.save}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

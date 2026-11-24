"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { settingsHref } from "./navigation";
import { settingsMessages } from "./messages";

type Props = { locale: Locale; className?: string; children?: ReactNode };

function ContextLink({ locale, className, children }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  return (
    <Link
      href={settingsHref(locale, pathname, search.toString())}
      className={className}
    >
      {children ?? settingsMessages[locale].title}
    </Link>
  );
}

export function SettingsLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={`/${props.locale}/settings`} className={props.className}>
          {props.children ?? settingsMessages[props.locale].title}
        </Link>
      }
    >
      <ContextLink {...props} />
    </Suspense>
  );
}

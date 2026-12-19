import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";

const messages = {
  ru: {
    title: "Вы мастер или специалист?",
    hint: "Создайте бесплатную страницу: клиенты найдут вас в каталоге Mesto и напишут прямо на сайте.",
    action: "Создать профиль мастера",
  },
  he: {
    title: "אתם בעלי מקצוע?",
    hint: "צרו עמוד בחינם: לקוחות ימצאו אתכם בקטלוג של Mesto ויכתבו לכם ישירות באתר.",
    action: "יצירת פרופיל מקצועי",
  },
} as const;

/**
 * A client's cabinet is about the client. Opening a specialist page is only
 * offered here; the setup itself lives behind the button.
 */
export function SpecialistOffer({ locale }: { locale: Locale }) {
  const t = messages[locale];
  return (
    <section
      aria-labelledby="specialist-offer-title"
      className="mt-10 flex max-w-2xl flex-col gap-4 rounded-3xl border border-primary/20 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="min-w-0">
        <h2
          id="specialist-offer-title"
          className="text-lg font-semibold tracking-tight"
        >
          {t.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground/70">
          {t.hint}
        </p>
      </div>
      <Button asChild variant="outline" className="min-h-11 shrink-0">
        <Link href={`/${locale}/dashboard/profile`}>{t.action}</Link>
      </Button>
    </section>
  );
}

import Link from "next/link";
import type { Locale } from "@/i18n/config";
import {
  teamMessages,
  weekRange,
  weeklyDemand,
  weeklyNumbers,
  weeklyTip,
  type TeamCard,
} from "./team";
import styles from "./messenger.module.css";

export function TeamBadge({ locale }: { locale: Locale }) {
  const label = teamMessages[locale].verified;
  return (
    <svg
      className={styles.teamBadge}
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path
        d="M7 12.5l3.2 3.2L17 9"
        stroke="var(--surface)"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Welcome and weekly report from «Команда Mesto», rendered in the UI language. */
export function TeamCardView({
  card,
  locale,
}: {
  card: TeamCard;
  locale: Locale;
}) {
  const t = teamMessages[locale];
  if (card.kind === "welcome")
    return (
      <div className={styles.teamCard}>
        <p className={styles.teamStrong}>{t.welcomeHi}</p>
        <p dir="auto">{t.welcomeBody(card.name)}</p>
        <p className={styles.teamStrong}>{t.tipsTitle}</p>
        <ol>
          {t.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ol>
        <p>{t.help}</p>
        <div className={styles.teamActions}>
          <Link href={`/${locale}/p/${card.slug}`} data-primary="">
            {t.openPage}
          </Link>
        </div>
      </div>
    );
  const numbers = weeklyNumbers(card, locale);
  const demand = weeklyDemand(card, locale);
  return (
    <div className={styles.teamCard}>
      <div className={styles.teamReportHead}>
        <p className={styles.teamTitle}>{t.weekTitle}</p>
        <p className={styles.teamDates}>{weekRange(card.week_start, locale)}</p>
      </div>
      <div className={styles.teamTiles}>
        {numbers.map((item, index) => (
          <div key={item.key} data-main={index === 0 || undefined}>
            <p className={styles.teamNumber}>{item.value}</p>
            <p className={styles.teamLabel}>{item.label}</p>
            {item.delta && <p className={styles.teamDelta}>{item.delta}</p>}
          </div>
        ))}
      </div>
      {demand && (
        <div className={styles.teamBox}>
          <p className={styles.teamBoxLabel}>📍 {t.demandLabel}</p>
          <p>{demand}</p>
        </div>
      )}
      <div className={styles.teamBox}>
        <p className={styles.teamBoxLabel}>💡 {t.tipLabel}</p>
        <p>{weeklyTip(card, locale)}</p>
      </div>
      <div className={styles.teamActions}>
        <Link href={`/${locale}/dashboard`} data-primary="">
          {t.improve}
        </Link>
      </div>
      <p className={styles.teamNote}>{t.honest}</p>
    </div>
  );
}

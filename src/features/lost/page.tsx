import Link from "next/link";
import { headers } from "next/headers";
import { LotFigure } from "./lot-figure";

const copy = {
  ru: {
    figure: "Квартал с пустым участком: здесь страницы нет",
    title: "Страница не найдена",
    text: "Возможно, ссылка устарела или мастер сменил адрес страницы.",
    link: "Все услуги",
  },
  he: {
    figure: "רחוב עם מגרש ריק: העמוד הזה לא קיים",
    title: "העמוד לא נמצא",
    text: "ייתכן שהקישור ישן או שבעל המקצוע שינה את כתובת העמוד.",
    link: "כל השירותים",
  },
} as const;

type Locale = keyof typeof copy;

export async function lostLocale(): Promise<Locale> {
  const value = (await headers()).get("x-mesto-locale");
  return value === "he" ? "he" : "ru";
}

// Route params are not available on a 404; the proxy passes the language from
// the path. The page language comes first, the other one below it.
export function LostPage({ locale }: { locale: Locale }) {
  const other: Locale = locale === "he" ? "ru" : "he";
  const main = copy[locale];
  const second = copy[other];
  return (
    <section className="lost-page">
      <LotFigure label={main.figure} />
      <div className="lost-copy">
        <p className="lost-code">404</p>
        <h1>{main.title}</h1>
        <p>{main.text}</p>
        <Link href={`/${locale}/services`}>{main.link}</Link>
        <div
          lang={other}
          dir={other === "he" ? "rtl" : "ltr"}
          className="lost-he"
        >
          <h2>{second.title}</h2>
          <p>{second.text}</p>
          <Link href={`/${other}/services`}>{second.link}</Link>
        </div>
      </div>
    </section>
  );
}

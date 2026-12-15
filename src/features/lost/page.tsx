import Link from "next/link";
import { LotFigure } from "./lot-figure";

// The locale is not known on a 404, so the page speaks both languages.
export function LostPage() {
  return (
    <section className="lost-page">
      <LotFigure label="Квартал с пустым участком: здесь страницы нет" />
      <div className="lost-copy">
        <p className="lost-code">404</p>
        <h1>Страница не найдена</h1>
        <p>Возможно, ссылка устарела или мастер сменил адрес страницы.</p>
        <Link href="/ru/services">Все услуги</Link>
        <div lang="he" dir="rtl" className="lost-he">
          <h2>העמוד לא נמצא</h2>
          <p>ייתכן שהקישור ישן או שבעל המקצוע שינה את כתובת העמוד.</p>
          <Link href="/he/services">כל השירותים</Link>
        </div>
      </div>
    </section>
  );
}

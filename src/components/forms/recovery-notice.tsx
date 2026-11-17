import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";

export function RecoveryNotice({
  locale,
  recovery,
}: {
  locale: Locale;
  recovery: {
    conflict: boolean;
    unavailable: boolean;
    restore: () => void;
    clear: () => void;
  };
}) {
  if (!recovery.conflict && !recovery.unavailable) return null;
  return (
    <div role="status" className="my-4 space-y-3 text-sm leading-relaxed">
      {recovery.unavailable && (
        <p>
          {locale === "ru"
            ? "Браузер не разрешает сохранить данные в этой вкладке. Сохраните изменения кнопкой перед обновлением страницы."
            : "הדפדפן אינו מאפשר לשמור נתונים בלשונית הזו. שמרו באמצעות הכפתור לפני רענון העמוד."}
        </p>
      )}
      {recovery.conflict && (
        <>
          <p>
            {locale === "ru"
              ? "Есть несохранённый текст из этой вкладки, но сохранённая версия уже изменилась. Восстановите свой текст для проверки или оставьте сохранённую версию."
              : "יש טקסט שלא נשמר מהלשונית הזו, אך הגרסה השמורה השתנתה. שחזרו את הטקסט לבדיקה או השאירו את הגרסה השמורה."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={recovery.restore}>
              {locale === "ru" ? "Восстановить мой текст" : "שחזור הטקסט שלי"}
            </Button>
            <Button type="button" variant="ghost" onClick={recovery.clear}>
              {locale === "ru"
                ? "Оставить сохранённую версию"
                : "השארת הגרסה השמורה"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

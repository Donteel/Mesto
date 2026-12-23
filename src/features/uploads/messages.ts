import type { Locale } from "@/i18n/config";

/** Why a photo was refused; the names are the error codes of the upload API. */
export const photoErrors: Record<
  Locale,
  Record<"unsupported" | "animated" | "damaged" | "tooManyPixels", string>
> = {
  ru: {
    unsupported:
      "Этот формат не поддерживается. Подойдёт фото JPEG, PNG, WebP, HEIC или AVIF.",
    animated: "Анимация не подходит. Выберите обычное фото.",
    damaged:
      "Файл повреждён или скачан не полностью. Откройте фото в галерее, дождитесь загрузки и попробуйте ещё раз.",
    tooManyPixels:
      "Слишком большое разрешение: можно до 50 мегапикселей. Уменьшите фото или загрузите его снимок экрана.",
  },
  he: {
    unsupported:
      "הפורמט הזה לא נתמך. אפשר להעלות תמונת JPEG,‏ PNG,‏ WebP,‏ HEIC או AVIF.",
    animated: "אנימציה לא מתאימה. בחרו תמונה רגילה.",
    damaged:
      "הקובץ פגום או לא ירד במלואו. פתחו את התמונה בגלריה, המתינו שתיטען ונסו שוב.",
    tooManyPixels:
      "הרזולוציה גבוהה מדי: אפשר עד 50 מגה־פיקסל. הקטינו את התמונה או העלו צילום מסך שלה.",
  },
};

export type PhotoErrorCode = keyof (typeof photoErrors)["ru"];
export const photoErrorCodes = Object.keys(photoErrors.ru) as PhotoErrorCode[];

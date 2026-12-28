import type { Locale } from "@/i18n/config";
import type { RatingBadgeId } from "./rating";
import type { ReviewReason } from "./schema";

/** «1 отзыв», «2 отзыва», «5 отзывов», «21 отзыв». */
function ruReviews(n: number) {
  const ten = n % 10;
  const hundred = n % 100;
  if (ten === 1 && hundred !== 11) return `${n} отзыв`;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14))
    return `${n} отзыва`;
  return `${n} отзывов`;
}

const heReviews = (n: number) => (n === 1 ? "ביקורת אחת" : `${n} ביקורות`);

type Messages = {
  title: string;
  count: (n: number) => string;
  none: string;
  outOfFive: (average: string) => string;
  badges: Record<RatingBadgeId, string>;
  write: string;
  writeTitle: string;
  editTitle: string;
  your: string;
  stars: string;
  starNames: readonly [string, string, string, string, string];
  starsLabel: (n: number) => string;
  text: string;
  date: string;
  publish: string;
  publishing: string;
  save: string;
  cancel: string;
  close: string;
  edit: string;
  remove: string;
  removeConfirm: string;
  published: string;
  saved: string;
  removed: string;
  more: string;
  loading: string;
  readMore: string;
  anonymous: string;
  edited: string;
  served: (date: string) => string;
  hiddenOwn: string;
  deletedOwn: string;
  signInTitle: string;
  signIn: string;
  signUp: string;
  back: string;
  reply: string;
  replyTitle: string;
  replyText: string;
  editReply: string;
  removeReply: string;
  removeReplyConfirm: string;
  report: string;
  reportTitle: string;
  reportReasons: Record<ReviewReason, string>;
  reportNote: string;
  reportSend: string;
  reportDone: string;
  ask: string;
  copied: string;
  off: string;
  sort: string;
  sortDefault: string;
  sortRating: string;
  errors: Record<ReviewError, string>;
};

export type ReviewError =
  | "stars"
  | "short"
  | "invalid"
  | "links"
  | "busy"
  | "removed"
  | "forbidden"
  | "notFound"
  | "signIn"
  | "unavailable";

const ru: Messages = {
  title: "Отзывы",
  count: ruReviews,
  none: "Пока нет отзывов",
  outOfFive: (average) => `Рейтинг ${average} из 5`,
  badges: { high: "Высокий рейтинг" },
  write: "Оставить отзыв",
  writeTitle: "Ваш отзыв",
  editTitle: "Изменить отзыв",
  your: "Ваш отзыв",
  stars: "Оценка",
  starNames: ["Очень плохо", "Плохо", "Удовлетворительно", "Хорошо", "Отлично"],
  starsLabel: (n) => `Оценка ${n} из 5`,
  text: "Отзыв",
  date: "Дата услуги",
  publish: "Опубликовать",
  publishing: "Публикуем…",
  save: "Сохранить",
  cancel: "Отмена",
  close: "Закрыть",
  edit: "Изменить",
  remove: "Удалить",
  removeConfirm: "Удалить отзыв?",
  published: "Отзыв опубликован",
  saved: "Изменения сохранены",
  removed: "Отзыв удалён",
  more: "Показать ещё",
  loading: "Загружаем…",
  readMore: "Читать дальше",
  anonymous: "Клиент Mesto",
  edited: "изменён",
  served: (date) => `Услуга: ${date}`,
  hiddenOwn: "Отзыв скрыт администрацией",
  deletedOwn: "Отзыв удалён администрацией",
  signInTitle: "Войдите, чтобы опубликовать отзыв",
  signIn: "Войти",
  signUp: "Зарегистрироваться",
  back: "Вернуться к отзыву",
  reply: "Ответить",
  replyTitle: "Ответ специалиста",
  replyText: "Ваш ответ",
  editReply: "Изменить ответ",
  removeReply: "Удалить ответ",
  removeReplyConfirm: "Удалить ответ?",
  report: "Пожаловаться",
  reportTitle: "Жалоба на отзыв",
  reportReasons: {
    abuse: "Оскорбления",
    spam: "Спам",
    false: "Ложная информация",
    manipulation: "Накрутка",
    personal: "Персональные данные",
    other: "Другая причина",
  },
  reportNote: "Комментарий",
  reportSend: "Отправить жалобу",
  reportDone: "Спасибо, мы проверим этот отзыв.",
  ask: "Попросить отзыв",
  copied: "Ссылка скопирована",
  off: "Отзывы выключены: этот раздел видит только команда сайта.",
  sort: "Порядок",
  sortDefault: "Рекомендуемые",
  sortRating: "По рейтингу",
  errors: {
    stars: "Поставьте оценку.",
    short: "Напишите хотя бы 10 символов.",
    invalid: "Проверьте оценку, текст и дату.",
    links: "Ссылки в отзывах не допускаются.",
    busy: "Слишком много отзывов подряд. Попробуйте позже.",
    removed: "Этот отзыв скрыт или удалён администрацией, изменить его нельзя.",
    forbidden: "Отзыв на свою страницу оставить нельзя.",
    notFound: "Отзыв или страница больше не доступны. Обновите страницу.",
    signIn: "Войдите в аккаунт.",
    unavailable: "Не получилось. Попробуйте ещё раз.",
  },
};

const he: Messages = {
  title: "ביקורות",
  count: heReviews,
  none: "עדיין אין ביקורות",
  outOfFive: (average) => `דירוג ${average} מתוך 5`,
  badges: { high: "דירוג גבוה" },
  write: "השארת ביקורת",
  writeTitle: "הביקורת שלך",
  editTitle: "עריכת ביקורת",
  your: "הביקורת שלך",
  stars: "דירוג",
  starNames: ["גרוע מאוד", "גרוע", "סביר", "טוב", "מצוין"],
  starsLabel: (n) => `דירוג ${n} מתוך 5`,
  text: "ביקורת",
  date: "תאריך השירות",
  publish: "פרסום",
  publishing: "מפרסמים…",
  save: "שמירה",
  cancel: "ביטול",
  close: "סגירה",
  edit: "עריכה",
  remove: "מחיקה",
  removeConfirm: "למחוק את הביקורת?",
  published: "הביקורת פורסמה",
  saved: "השינויים נשמרו",
  removed: "הביקורת נמחקה",
  more: "הצגת עוד",
  loading: "טוענים…",
  readMore: "להמשך קריאה",
  anonymous: "לקוח Mesto",
  edited: "נערכה",
  served: (date) => `שירות: ${date}`,
  hiddenOwn: "הביקורת הוסתרה על ידי הנהלת האתר",
  deletedOwn: "הביקורת נמחקה על ידי הנהלת האתר",
  signInTitle: "כדי לפרסם את הביקורת, יש להתחבר",
  signIn: "כניסה",
  signUp: "הרשמה",
  back: "חזרה לביקורת",
  reply: "תגובה",
  replyTitle: "תגובת בעל המקצוע",
  replyText: "התגובה שלך",
  editReply: "עריכת התגובה",
  removeReply: "מחיקת התגובה",
  removeReplyConfirm: "למחוק את התגובה?",
  report: "דיווח",
  reportTitle: "דיווח על ביקורת",
  reportReasons: {
    abuse: "עלבונות",
    spam: "ספאם",
    false: "מידע שקרי",
    manipulation: "ניפוח דירוג",
    personal: "פרטים אישיים",
    other: "סיבה אחרת",
  },
  reportNote: "הערה",
  reportSend: "שליחת הדיווח",
  reportDone: "תודה, נבדוק את הביקורת.",
  ask: "בקשת ביקורת",
  copied: "הקישור הועתק",
  off: "הביקורות כבויות: רק צוות האתר רואה את האזור הזה.",
  sort: "סדר",
  sortDefault: "מומלצים",
  sortRating: "לפי דירוג",
  errors: {
    stars: "יש לבחור דירוג.",
    short: "יש לכתוב לפחות 10 תווים.",
    invalid: "בדקו את הדירוג, הטקסט והתאריך.",
    links: "אי אפשר להוסיף קישורים בביקורות.",
    busy: "יותר מדי ביקורות ברצף. נסו שוב מאוחר יותר.",
    removed: "הביקורת הוסתרה או נמחקה על ידי הנהלת האתר ואי אפשר לערוך אותה.",
    forbidden: "אי אפשר לכתוב ביקורת על הדף שלך.",
    notFound: "הביקורת או הדף כבר לא זמינים. רעננו את הדף.",
    signIn: "יש להתחבר לחשבון.",
    unavailable: "לא הצלחנו. נסו שוב.",
  },
};

export const reviewMessages: Record<Locale, Messages> = { ru, he };

export const adminReviewMessages = {
  ru: {
    title: "Отзывы",
    filters: {
      all: "Все",
      published: "Опубликованные",
      reported: "С жалобами",
      hidden: "Скрытые",
      deleted: "Удалённые",
    },
    status: {
      published: "опубликован",
      hidden: "скрыт",
      deleted: "удалён",
    },
    allStars: "Все оценки",
    none: "Отзывов нет.",
    on: "Отзывы включены",
    offState: "Отзывы выключены",
    enable: "Включить отзывы",
    disable: "Выключить отзывы",
    enableConfirm:
      "Включить отзывы для всех? Все опубликованные отзывы станут видны посетителям.",
    disableConfirm:
      "Выключить отзывы? Рейтинг и отзывы исчезнут с сайта, данные сохранятся.",
    author: "Автор",
    by: "Автор удалил отзыв",
    reason: "Причина",
    reply: "Ответ специалиста",
    complaint: "Жалоба",
    fromMaster: "от специалиста",
    reasonPlaceholder: "Причина скрытия",
    hide: "Скрыть",
    restore: "Восстановить",
    remove: "Удалить",
    removeConfirm: "Удалить отзыв? Он перестанет учитываться в рейтинге.",
    dismiss: "Отклонить жалобы",
    open: "Открыть страницу",
    done: "Готово",
    failed: "Не получилось. Обновите страницу.",
    prev: "Назад",
    next: "Далее",
    served: "услуга",
  },
  he: {
    title: "ביקורות",
    filters: {
      all: "הכול",
      published: "מפורסמות",
      reported: "עם דיווחים",
      hidden: "מוסתרות",
      deleted: "נמחקו",
    },
    status: { published: "מפורסמת", hidden: "מוסתרת", deleted: "נמחקה" },
    allStars: "כל הדירוגים",
    none: "אין ביקורות.",
    on: "הביקורות פעילות",
    offState: "הביקורות כבויות",
    enable: "הפעלת ביקורות",
    disable: "כיבוי ביקורות",
    enableConfirm: "להפעיל ביקורות לכולם? כל הביקורות המפורסמות יוצגו למבקרים.",
    disableConfirm:
      "לכבות ביקורות? הדירוג והביקורות ייעלמו מהאתר, הנתונים יישמרו.",
    author: "מחבר",
    by: "המחבר מחק את הביקורת",
    reason: "סיבה",
    reply: "תגובת בעל המקצוע",
    complaint: "דיווח",
    fromMaster: "מבעל המקצוע",
    reasonPlaceholder: "סיבת ההסתרה",
    hide: "הסתרה",
    restore: "שחזור",
    remove: "מחיקה",
    removeConfirm: "למחוק את הביקורת? היא לא תיכלל בדירוג.",
    dismiss: "דחיית הדיווחים",
    open: "פתיחת הדף",
    done: "בוצע",
    failed: "לא הצלחנו. רעננו את הדף.",
    prev: "הקודם",
    next: "הבא",
    served: "שירות",
  },
} as const;

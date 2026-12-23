import type { Locale } from "@/i18n/config";
import { MAX_VIDEOS, MAX_WORKS } from "@/features/works/schema";
import { photoErrors } from "@/features/uploads/messages";
import { MAX_ALBUMS } from "./schema";

const ru = {
  title: "Мои работы",
  all: "Все",
  allPhotos: "Все фото",
  albums: "Альбомы",
  wall: "Фото на стене",
  photo: "Фото",
  video: "Видео",
  unavailable: "Превью недоступно",
  back: "Все альбомы",
  createAlbum: "Создать альбом",
  albumName: "Название альбома",
  renameAlbum: "Переименовать",
  deleteAlbum: "Удалить альбом",
  deleteAlbumConfirm: "Удалить альбом? Фото останутся в разделе «Мои работы».",
  albumActions: "Действия с альбомом",
  actions: "Действия с фото",
  share: "Поделиться",
  copied: "Ссылка скопирована",
  editCaption: "Изменить описание",
  caption: "Описание",
  toAlbum: "Переместить в альбом",
  noAlbum: "Без альбома",
  remove: "Удалить",
  removePhoto: "Удалить фото?",
  removeVideo: "Удалить видео?",
  removeWall: "Удалить фото? Из записи в ленте оно тоже исчезнет.",
  save: "Сохранить",
  saving: "Сохраняем…",
  cancel: "Отмена",
  close: "Закрыть",
  closeConfirm: "Закрыть окно? Описания фото не сохранятся.",
  add: "Добавить",
  addLabel: "Добавить фото или видео",
  newPhotos: "Новые фото",
  upload: "Загрузить",
  uploading: "Загружаем",
  processing: "Обрабатываем…",
  uploaded: "Фото добавлены",
  drop: "Убрать",
  album: "Альбом",
  limit: `Можно до ${MAX_WORKS} фото и видео, из них до ${MAX_VIDEOS} видео.`,
  albumLimit: `Можно до ${MAX_ALBUMS} альбомов.`,
  ...photoErrors.ru,
  tooLarge: "Фото слишком большое: можно до 25 МБ.",
  videoTooLarge: "Видео слишком большое: можно до 25 МБ и 60 секунд.",
  invalidFile: "Видео не читается. Подойдёт MP4, MOV или WebM.",
  busy: "Сервер занят. Попробуйте ещё раз через минуту.",
  failed: "Не получилось. Попробуйте ещё раз.",
  conflict: "Профиль изменился в другой вкладке. Обновите страницу.",
  notPublic:
    "Сохранено, но не попало на публичную страницу. Откройте настройки профиля и сохраните раздел.",
};

const he: typeof ru = {
  title: "העבודות שלי",
  all: "הכול",
  allPhotos: "כל התמונות",
  albums: "אלבומים",
  wall: "תמונות מהפוסטים",
  photo: "תמונה",
  video: "סרטון",
  unavailable: "התצוגה המקדימה לא זמינה",
  back: "כל האלבומים",
  createAlbum: "יצירת אלבום",
  albumName: "שם האלבום",
  renameAlbum: "שינוי שם",
  deleteAlbum: "מחיקת האלבום",
  deleteAlbumConfirm: "למחוק את האלבום? התמונות יישארו במדור ״העבודות שלי״.",
  albumActions: "פעולות באלבום",
  actions: "פעולות בתמונה",
  share: "שיתוף",
  copied: "הקישור הועתק",
  editCaption: "עריכת התיאור",
  caption: "תיאור",
  toAlbum: "העברה לאלבום",
  noAlbum: "ללא אלבום",
  remove: "מחיקה",
  removePhoto: "למחוק את התמונה?",
  removeVideo: "למחוק את הסרטון?",
  removeWall: "למחוק את התמונה? היא תוסר גם מהפוסט בפיד.",
  save: "שמירה",
  saving: "שומרים…",
  cancel: "ביטול",
  close: "סגירה",
  closeConfirm: "לסגור את החלון? תיאורי התמונות לא יישמרו.",
  add: "הוספה",
  addLabel: "הוספת תמונה או סרטון",
  newPhotos: "תמונות חדשות",
  upload: "העלאה",
  uploading: "מעלים",
  processing: "מעבדים…",
  uploaded: "התמונות נוספו",
  drop: "הסרה",
  album: "אלבום",
  limit: `אפשר עד ${MAX_WORKS} תמונות וסרטונים, מתוכם עד ${MAX_VIDEOS} סרטונים.`,
  albumLimit: `אפשר עד ${MAX_ALBUMS} אלבומים.`,
  ...photoErrors.he,
  tooLarge: "התמונה גדולה מדי: אפשר עד 25MB.",
  videoTooLarge: "הסרטון גדול מדי: אפשר עד 25MB ו־60 שניות.",
  invalidFile: "לא ניתן לקרוא את הסרטון. אפשר MP4,‏ MOV או WebM.",
  busy: "השרת עסוק. נסו שוב בעוד דקה.",
  failed: "לא הצלחנו. נסו שוב.",
  conflict: "הפרופיל השתנה בלשונית אחרת. רעננו את הדף.",
  notPublic:
    "נשמר, אך לא עודכן בדף הציבורי. פתחו את הגדרות הפרופיל ושמרו את האזור.",
};

export type PhotoMessages = typeof ru;
export const photoMessages: Record<Locale, PhotoMessages> = { ru, he };

/** Text for an error code of the works API or of a photo action. */
export function photoError(t: PhotoMessages, code?: string, video = false) {
  if (video && code === "tooLarge") return t.videoTooLarge;
  switch (code) {
    case "conflict":
    case "limit":
    case "tooLarge":
    case "invalidFile":
    case "unsupported":
    case "animated":
    case "damaged":
    case "tooManyPixels":
    case "busy":
      return t[code];
    default:
      return t.failed;
  }
}

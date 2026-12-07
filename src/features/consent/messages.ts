import type { Locale } from "@/i18n/config";

export const consentMessages: Record<
  Locale,
  {
    termsBefore: string;
    termsLink: string;
    and: string;
    privacyLink: string;
    marketing: string;
    required: string;
    title: string;
    intro: string;
    submit: string;
    pending: string;
    save: string;
    unavailable: string;
    signOut: string;
    newsletterTitle: string;
    newsletterHint: string;
    newsletterOn: string;
    newsletterSaved: string;
    newsletterOff: string;
  }
> = {
  ru: {
    termsBefore: "Я принимаю ",
    termsLink: "Условия использования",
    and: " и ",
    privacyLink: "Политику конфиденциальности",
    marketing:
      "Хочу получать новости и полезные предложения Mesto на почту (необязательно, отписаться можно в любой момент)",
    required: "Чтобы продолжить, отметьте согласие с условиями и политикой.",
    title: "Ещё один шаг",
    intro:
      "Мы обновили правила сервиса. Чтобы пользоваться аккаунтом, подтвердите, что вы с ними согласны.",
    submit: "Продолжить",
    pending: "Сохраняем…",
    save: "Сохранить",
    unavailable: "Не удалось сохранить. Попробуйте ещё раз.",
    signOut: "Выйти",
    newsletterTitle: "Рассылка Mesto",
    newsletterHint:
      "Новости сервиса, советы и предложения для специалистов и клиентов. Служебные письма (подтверждение почты, новые сообщения) приходят в любом случае.",
    newsletterOn: "Получать рассылку на почту",
    newsletterSaved: "Вы подписаны на рассылку.",
    newsletterOff: "Вы отписаны от рассылки.",
  },
  he: {
    termsBefore: "אני מסכים/ה ל",
    termsLink: "תנאי השימוש",
    and: " ול",
    privacyLink: "מדיניות הפרטיות",
    marketing:
      "אני רוצה לקבל באימייל עדכונים והצעות מועילות מ-Mesto (לא חובה, אפשר להסיר את ההרשמה בכל עת)",
    required: "כדי להמשיך, סמנו את ההסכמה לתנאים ולמדיניות.",
    title: "עוד צעד אחד",
    intro: "עדכנו את כללי השירות. כדי להשתמש בחשבון, אשרו שאתם מסכימים להם.",
    submit: "המשך",
    pending: "שומרים…",
    save: "שמירה",
    unavailable: "השמירה נכשלה. נסו שוב.",
    signOut: "יציאה",
    newsletterTitle: "הדיוור של Mesto",
    newsletterHint:
      "עדכוני השירות, טיפים והצעות לאנשי מקצוע וללקוחות. הודעות שירות (אימות כתובת, הודעות חדשות) נשלחות בכל מקרה.",
    newsletterOn: "לקבל דיוור באימייל",
    newsletterSaved: "נרשמתם לדיוור.",
    newsletterOff: "הוסרתם מהדיוור.",
  },
};

-- Starter content for the Q&A section (26 topics, Russian and Hebrew).
-- Questions are shown as "from a visitor"; answers are signed "Команда Mesto".
-- Idempotent: an existing address or topic is left untouched. Apply once in production:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/content/20261206_questions_topics.sql
begin;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-manikyur-s-gel-lakom', 'ru', 'gel-manicure-price', 'beauty', $qa$Сколько стоит маникюр с гель-лаком в Израиле?$qa$,
    (select code from public.categories where code = 'manicure'), 'published', now() - interval '1 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-manikyur-s-gel-lakom' or (topic = 'gel-manicure-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Цена зависит от города, опыта мастера и формата: салон или работа на дому. Ориентиры на конец 2026 года:

- гель-лак без дизайна: обычно 100–180 ₪
- снятие старого покрытия: часто входит в цену, иногда +20–40 ₪
- простой дизайн: от 10–20 ₪ за ноготь или фиксированная доплата
- наращивание: примерно 200–350 ₪, коррекция дешевле

В Тель-Авиве и центре цены выше, в периферии ниже. Мастера, работающие на дому, обычно дешевле салонов.

Перед записью уточните, что входит в цену (снятие, укрепление, форма), и посмотрите фото работ в профиле мастера. Хорошо сделанный гель-лак держится 3–4 недели без сколов, поэтому самая низкая цена не всегда самая выгодная.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-manikur-gel', 'he', 'gel-manicure-price', 'beauty', $qa$כמה עולה מניקור ג׳ל בישראל?$qa$,
    (select code from public.categories where code = 'manicure'), 'published', now() - interval '2 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-manikur-gel' or (topic = 'gel-manicure-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$המחיר תלוי בעיר, בניסיון של המניקוריסטית ובשאלה אם מדובר בסלון או בעבודה מהבית. טווחים משוערים לסוף 2026:

- לק ג׳ל בלי עיצוב: בדרך כלל 100–180 ₪
- הסרת לק קודם: לרוב כלולה, לפעמים ‎+20–40 ₪
- עיצוב פשוט: מ-10–20 ₪ לציפורן או תוספת קבועה
- בניית ציפורניים: בערך 200–350 ₪, מילוי זול יותר

בתל אביב ובמרכז המחירים גבוהים יותר, בפריפריה נמוכים יותר. מי שעובדת מהבית בדרך כלל זולה מסלון.

לפני שקובעים תור כדאי לשאול מה כלול במחיר (הסרה, חיזוק, מבנה) ולראות תמונות עבודות בפרופיל. לק ג׳ל טוב מחזיק 3–4 שבועות בלי להתקלף, כך שהמחיר הנמוך ביותר הוא לא תמיד המשתלם ביותר.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-derzhitsya-narashchivanie-resnits', 'ru', 'lash-extensions', 'beauty', $qa$Сколько держится наращивание ресниц и когда делать коррекцию?$qa$,
    (select code from public.categories where code = 'brows-lashes'), 'published', now() - interval '3 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-derzhitsya-narashchivanie-resnits' or (topic = 'lash-extensions' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Наращенные ресницы держатся примерно 3–5 недель: они выпадают вместе с вашими натуральными ресницами, которые обновляются постоянно. Коррекцию обычно делают раз в 2–3 недели, пока на месте больше половины ресниц.

Что продлевает результат:

- первые сутки не мочить ресницы и не ходить в сауну;
- не тереть глаза и не спать лицом в подушку;
- использовать средства для снятия макияжа без масел;
- расчёсывать ресницы щёточкой.

Если ресницы выпадают через неделю, причина обычно в подготовке, клее или неправильно подобранной длине. Хороший мастер подбирает толщину и длину так, чтобы не перегружать натуральные ресницы. Перед первой процедурой спросите о тесте на аллергию к клею.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-zman-machzika-haarachat-risim', 'he', 'lash-extensions', 'beauty', $qa$כמה זמן מחזיקה הארכת ריסים ומתי עושים מילוי?$qa$,
    (select code from public.categories where code = 'brows-lashes'), 'published', now() - interval '4 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-zman-machzika-haarachat-risim' or (topic = 'lash-extensions' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$ריסים מוארכים מחזיקים בערך 3–5 שבועות: הם נושרים יחד עם הריסים הטבעיים שמתחלפים כל הזמן. מילוי עושים בדרך כלל כל 2–3 שבועות, כל עוד יותר ממחצית הריסים במקום.

מה עוזר להאריך את התוצאה:

- ביממה הראשונה לא להרטיב ולא להיכנס לסאונה;
- לא לשפשף את העיניים ולא לישון עם הפנים בכרית;
- להסיר איפור בלי שמנים;
- לסרק את הריסים במברשת.

אם הריסים נושרים אחרי שבוע, הסיבה בדרך כלל בהכנה, בדבק או באורך שלא מתאים. מקצוענית טובה בוחרת עובי ואורך שלא מכבידים על הריס הטבעי. לפני הטיפול הראשון כדאי לשאול על בדיקת רגישות לדבק.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'lazernaya-epilyatsiya-skolko-seansov', 'ru', 'laser-hair-removal', 'beauty', $qa$Лазерная эпиляция: сколько сеансов нужно и сколько это стоит?$qa$,
    (select code from public.categories where code = 'laser-hair-removal'), 'published', now() - interval '5 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'lazernaya-epilyatsiya-skolko-seansov' or (topic = 'laser-hair-removal' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Обычно нужно 6–10 сеансов с интервалом 4–8 недель, в зависимости от зоны, типа кожи и цвета волос. Лазер лучше всего работает на тёмных волосах; светлые и седые волосы удаляются плохо. Потом иногда нужны поддерживающие процедуры раз в несколько месяцев.

Цена сильно зависит от зоны и от того, покупаете ли вы пакет. В Израиле клиники и частные кабинеты часто продают абонементы на несколько сеансов, и один сеанс в пакете выходит заметно дешевле разового.

На что обратить внимание:

- какой аппарат используется и подходит ли он вашему типу кожи;
- есть ли у специалиста обучение и тестовая вспышка перед курсом;
- перед процедурой нельзя загорать, а волосы нужно сбрить, а не выщипывать.

Попросите у мастера точный прайс по нужным зонам: цены на подмышки, ноги и бикини отличаются в разы.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-tipulim-hasarat-sear-belayzer', 'he', 'laser-hair-removal', 'beauty', $qa$הסרת שיער בלייזר: כמה טיפולים צריך וכמה זה עולה?$qa$,
    (select code from public.categories where code = 'laser-hair-removal'), 'published', now() - interval '6 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-tipulim-hasarat-sear-belayzer' or (topic = 'laser-hair-removal' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$בדרך כלל צריך 6–10 טיפולים בהפרש של 4–8 שבועות, לפי האזור, סוג העור וצבע השיער. לייזר עובד הכי טוב על שיער כהה; שיער בהיר או לבן כמעט לא מוסר. אחר כך לפעמים צריך טיפולי תחזוקה פעם בכמה חודשים.

המחיר משתנה מאוד לפי האזור והאם קונים חבילה. קליניקות רבות מוכרות חבילות של כמה טיפולים, ואז טיפול בודד יוצא זול משמעותית.

על מה לשים לב:

- איזה מכשיר משמשים והאם הוא מתאים לסוג העור שלך;
- האם יש למטפלת הכשרה והאם עושים בדיקת ניסיון לפני הסדרה;
- לפני הטיפול לא משתזפים, ומגלחים את השיער ולא מורטים.

בקשו מחירון מדויק לאזורים שאתם צריכים: בית שחי, רגליים ומפשעה שונים מאוד במחיר.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'permanentnyy-makiyazh-brovey-skolko-derzhitsya', 'ru', 'permanent-brows', 'beauty', $qa$Перманентный макияж бровей: сколько держится и больно ли?$qa$,
    (select code from public.categories where code = 'permanent-makeup'), 'published', now() - interval '7 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'permanentnyy-makiyazh-brovey-skolko-derzhitsya' or (topic = 'permanent-brows' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Перманентный макияж бровей держится в среднем 1–3 года. На жирной коже и при частом загаре пигмент уходит быстрее. Через 4–6 недель после первой процедуры делают коррекцию, она обычно входит в цену или стоит дешевле.

Больно ли? Мастер наносит обезболивающий крем, поэтому большинство описывает ощущения как терпимые. Чувствительность зависит от техники: пудровое напыление обычно мягче микроблейдинга.

Первые 7–10 дней брови шелушатся и выглядят темнее, это нормально. В этот период нельзя тереть брови, загорать и ходить в бассейн.

Перед записью посмотрите фото работ мастера именно со свежими и зажившими бровями, спросите о стерильности инструментов и о пигментах. Если у вас были келоидные рубцы, беременность или кожные заболевания, сначала посоветуйтесь с врачом.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-zman-machzik-ipur-kavua-gabot', 'he', 'permanent-brows', 'beauty', $qa$איפור קבוע לגבות: כמה זמן מחזיק והאם כואב?$qa$,
    (select code from public.categories where code = 'permanent-makeup'), 'published', now() - interval '8 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-zman-machzik-ipur-kavua-gabot' or (topic = 'permanent-brows' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$איפור קבוע לגבות מחזיק בממוצע שנה עד שלוש. בעור שמן ובחשיפה רבה לשמש הפיגמנט דוהה מהר יותר. 4–6 שבועות אחרי הטיפול הראשון עושים טיפול השלמה, שבדרך כלל כלול במחיר או זול יותר.

האם כואב? המטפלת מורחת משחת הרדמה, ורוב הנשים מתארות תחושה נסבלת. הרגישות תלויה בטכניקה: הצללת פודרה בדרך כלל עדינה יותר ממיקרובליידינג.

ב-7–10 הימים הראשונים הגבות מתקלפות ונראות כהות יותר, וזה נורמלי. בתקופה הזאת לא משפשפים, לא משתזפים ולא נכנסים לבריכה.

לפני שקובעים, ראו תמונות של עבודות טריות וגם אחרי החלמה, ושאלו על עיקור הכלים ועל הפיגמנטים. אם היו צלקות קלואידיות, הריון או מחלות עור, התייעצו קודם עם רופא.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-nayti-mastera-govoryashchego-po-russki', 'ru', 'russian-speaking-master', 'beauty', $qa$Как найти мастера в Израиле, который говорит по-русски?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '9 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-nayti-mastera-govoryashchego-po-russki' or (topic = 'russian-speaking-master' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Самый простой способ сейчас: каталоги мастеров на русском языке, такие как Mesto. На странице каждого мастера видно, в каком городе он работает, фото работ и цены, а написать можно прямо на сайте или в WhatsApp, без посредников.

Что ещё помогает:

- группы своего города в Facebook и Telegram, но там сложнее проверить мастера;
- рекомендации соседей и коллег;
- поиск в Google на русском: «маникюр Ришон», «сантехник Хайфа».

Когда выбираете, смотрите не только на язык, но и на реальные фото работ, понятные цены и то, как быстро мастер отвечает. Договоритесь заранее о цене и о том, что в неё входит.

Если вы сами мастер и говорите по-русски, создайте бесплатную страницу на Mesto: клиенты из вашего города смогут найти вас по услуге и городу.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-motzim-baal-miktzoa-dover-rusit', 'he', 'russian-speaking-master', 'beauty', $qa$איך מוצאים בעל מקצוע דובר רוסית בישראל?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '10 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-motzim-baal-miktzoa-dover-rusit' or (topic = 'russian-speaking-master' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$הדרך הפשוטה ביותר היום היא קטלוגים של בעלי מקצוע ברוסית ובעברית, כמו Mesto. בכל עמוד רואים באיזו עיר בעל המקצוע עובד, תמונות עבודות ומחירים, ואפשר לפנות ישירות באתר או בוואטסאפ, בלי מתווכים.

מה עוד עוזר:

- קבוצות העיר בפייסבוק ובטלגרם, אבל שם קשה יותר לבדוק את בעל המקצוע;
- המלצות של שכנים ועמיתים לעבודה;
- חיפוש בגוגל ברוסית, למשל «маникюр Ришон» או «сантехник Хайфа».

כשבוחרים, כדאי להסתכל לא רק על השפה אלא גם על תמונות עבודות אמיתיות, מחירים ברורים ומהירות התגובה. סכמו מראש על המחיר ועל מה שכלול בו.

אם אתם בעלי מקצוע, צרו עמוד חינם ב-Mesto: לקוחות מהעיר שלכם ימצאו אתכם לפי שירות ועיר.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-vyzvat-santehnika', 'ru', 'plumber-price', 'home', $qa$Сколько стоит вызвать сантехника в Израиле?$qa$,
    (select code from public.categories where code = 'plumbing'), 'published', now() - interval '11 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-vyzvat-santehnika' or (topic = 'plumber-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Выезд сантехника в рабочее время (вс–чт, примерно 7:00–19:00) стоит в среднем 250–350 ₪, по данным израильских прайс-листов на 2025–2026 годы. Обычно в эту сумму входит приезд и диагностика, а работа оплачивается отдельно.

Примерные цены на частые работы:

- засор унитаза или раковины: 350–550 ₪
- ремонт протекающего крана: 300–450 ₪
- замена или установка смесителя: 350–650 ₪
- ремонт сливного бачка: 340–450 ₪

Ночью, в шабат и праздники вызов обычно в 1,5–2 раза дороже. Скрытая протечка в стене с вскрытием и поиском места может стоить несколько тысяч шекелей.

Совет: по телефону опишите проблему как можно подробнее и спросите, сколько стоит выезд и входит ли он в цену работы. Попросите квитанцию (кабалу или хешбонит), она пригодится, если придётся обращаться в страховую.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-instalator', 'he', 'plumber-price', 'home', $qa$כמה עולה אינסטלטור בישראל?$qa$,
    (select code from public.categories where code = 'plumbing'), 'published', now() - interval '12 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-instalator' or (topic = 'plumber-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$ביקור אינסטלטור בשעות העבודה (א׳–ה׳, בערך 7:00–19:00) עולה בממוצע 250–350 ₪, לפי מחירונים ישראליים לשנים 2025–2026. בדרך כלל זה כולל הגעה ואבחון, והעבודה מתומחרת בנפרד.

מחירים משוערים לעבודות נפוצות:

- סתימה באסלה או בכיור: 350–550 ₪
- תיקון ברז מטפטף: 300–450 ₪
- החלפה או התקנת ברז: 350–650 ₪
- תיקון ניאגרה: 340–450 ₪

בלילה, בשבת ובחג הקריאה יקרה בדרך כלל פי 1.5 עד 2. נזילה סמויה בקיר עם פתיחה ואיתור יכולה להגיע לכמה אלפי שקלים.

טיפ: תארו בטלפון את הבעיה כמה שיותר מפורט ושאלו כמה עולה הביקור והאם הוא נכלל במחיר העבודה. בקשו קבלה או חשבונית, היא תעזור אם תצטרכו לפנות לביטוח.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-elektrik', 'ru', 'electrician-price', 'home', $qa$Сколько стоит электрик за вызов в Израиле?$qa$,
    (select code from public.categories where code = 'electrical-services'), 'published', now() - interval '13 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-elektrik' or (topic = 'electrician-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Вызов электрика в будний день обычно стоит 150–350 ₪ за выезд и проверку, в зависимости от города и срочности. Работа сверх этого оплачивается отдельно: замена розетки или выключателя, поиск замыкания, установка светильника.

Ночью, в шабат и праздники цены выше. Крупные работы, например замену электрощита или новую проводку, электрик считает отдельно после осмотра.

Важно: в Израиле электромонтажные работы может делать только электрик с лицензией (רישיון חשמלאי). У лицензий есть уровни, и не каждый электрик имеет право работать со щитом или большим подключением. Спросите номер лицензии и проверьте его, о том, как это сделать, есть отдельный вопрос в этом разделе.

Чтобы не переплатить, договоритесь о цене заранее и попросите хешбонит после работы.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-chashmalai', 'he', 'electrician-price', 'home', $qa$כמה עולה חשמלאי לביקור בישראל?$qa$,
    (select code from public.categories where code = 'electrical-services'), 'published', now() - interval '14 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-chashmalai' or (topic = 'electrician-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$קריאה לחשמלאי ביום חול עולה בדרך כלל 150–350 ₪ על הגעה ובדיקה, לפי העיר והדחיפות. העבודה עצמה מתומחרת בנפרד: החלפת שקע או מפסק, איתור קצר, התקנת גוף תאורה.

בלילה, בשבת ובחג המחירים גבוהים יותר. עבודות גדולות, כמו החלפת לוח חשמל או חיווט חדש, מתומחרות אחרי בדיקה במקום.

חשוב: בישראל רק חשמלאי עם רישיון רשאי לבצע עבודות חשמל. לרישיונות יש דרגות, ולא כל חשמלאי מורשה לעבוד על לוח או על חיבור גדול. בקשו את מספר הרישיון ובדקו אותו, על איך בודקים יש שאלה נפרדת במדור הזה.

כדי לא לשלם יותר מדי, סכמו על המחיר מראש ובקשו חשבונית בסוף העבודה.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-proverit-litsenziyu-elektrika', 'ru', 'electrician-license', 'home', $qa$Как проверить, что у электрика есть лицензия?$qa$,
    (select code from public.categories where code = 'electrical-services'), 'published', now() - interval '15 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-proverit-litsenziyu-elektrika' or (topic = 'electrician-license' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$В Израиле все электрики с лицензией внесены в государственный реестр (פנקס החשמלאים), который ведёт Отдел лицензирования электриков (המחלקה לרישוי חשמלאים). Проверить электрика можно бесплатно на сайте gov.il: в разделе этого отдела есть поиск по реестру, где вводят номер лицензии или имя электрика.

Что вы увидите:

- действует ли лицензия;
- её уровень: например, חשמלאי מעשי, מוסמך, הנדסאי, מהנדס. От уровня зависит, какую мощность подключения электрику разрешено делать.

Нормальный электрик сам назовёт номер лицензии и не обидится на проверку. Если мастер отказывается его назвать, лучше искать другого.

Зачем это нужно: работа без лицензии опасна, и при пожаре или аварии страховая компания может отказать в выплате, если выяснится, что проводку делал человек без лицензии.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-bodkim-rishyon-chashmalai', 'he', 'electrician-license', 'home', $qa$איך בודקים שלחשמלאי יש רישיון?$qa$,
    (select code from public.categories where code = 'electrical-services'), 'published', now() - interval '16 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-bodkim-rishyon-chashmalai' or (topic = 'electrician-license' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$בישראל כל החשמלאים המורשים רשומים בפנקס החשמלאים, שמנהלת המחלקה לרישוי חשמלאים. אפשר לבדוק חשמלאי בחינם באתר gov.il: בעמוד של המחלקה יש חיפוש בפנקס לפי מספר רישיון או שם.

מה רואים בבדיקה:

- האם הרישיון בתוקף;
- את דרגת הרישיון, למשל חשמלאי מעשי, מוסמך, הנדסאי או מהנדס. הדרגה קובעת לאיזה גודל חיבור מותר לחשמלאי לעבוד.

חשמלאי רציני ייתן את מספר הרישיון בלי בעיה ולא ייעלב מבדיקה. אם הוא מסרב, עדיף לחפש מישהו אחר.

למה זה חשוב: עבודה בלי רישיון מסוכנת, ובמקרה של שריפה או תקלה חברת הביטוח עלולה לסרב לשלם אם יתברר שהחשמל בוצע על ידי מי שאין לו רישיון.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-chistka-kondicionera', 'ru', 'ac-cleaning', 'home', $qa$Сколько стоит чистка кондиционера (мазгана)?$qa$,
    (select code from public.categories where code = 'air-conditioning'), 'published', now() - interval '17 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-chistka-kondicionera' or (topic = 'ac-cleaning' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Глубокая чистка настенного кондиционера стоит примерно 400–600 ₪ за блок, по данным израильских прайс-листов на 2025–2026 годы. Для мощных блоков и мини-центральных систем цена может быть до 40% выше.

Что входит в глубокую чистку: разборка внутреннего блока, промывка теплообменника и вентилятора, чистка дренажа, дезинфекция. Простая чистка фильтров дешевле, и её можно делать самостоятельно раз в 2–4 недели в сезон.

Глубокую чистку рекомендуют делать хотя бы раз в год, лучше весной перед жарой. Признаки, что пора: неприятный запах при включении, капает вода из внутреннего блока, кондиционер плохо охлаждает.

Если течёт вода, часто дело в забитом дренаже, а не в поломке. Хороший техник сначала проверит это, а не предложит сразу «заправку газом».$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-nikui-mazgan', 'he', 'ac-cleaning', 'home', $qa$כמה עולה ניקוי מזגן?$qa$,
    (select code from public.categories where code = 'air-conditioning'), 'published', now() - interval '18 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-nikui-mazgan' or (topic = 'ac-cleaning' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$ניקוי יסודי של מזגן עילי עולה בערך 400–600 ₪ ליחידה, לפי מחירונים ישראליים לשנים 2025–2026. ביחידות חזקות ובמיני מרכזי המחיר יכול להיות גבוה עד 40%.

מה כולל ניקוי יסודי: פירוק היחידה הפנימית, שטיפת המאייד והמאוורר, ניקוי הניקוז וחיטוי. ניקוי פילטרים פשוט זול יותר, ואפשר לעשות אותו לבד כל 2–4 שבועות בעונה.

ממליצים על ניקוי יסודי לפחות פעם בשנה, עדיף באביב לפני החום. סימנים שהגיע הזמן: ריח לא נעים בהפעלה, טפטוף מהיחידה הפנימית, קירור חלש.

אם המזגן מטפטף, הרבה פעמים הבעיה היא ניקוז סתום ולא תקלה. טכנאי טוב יבדוק את זה קודם ולא יציע מיד «מילוי גז».$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'chto-delat-s-plesenyu-na-stene', 'ru', 'mold-dampness', 'home', $qa$Что делать с сыростью и плесенью на стене (ретивут)?$qa$,
    (select code from public.categories where code = 'mold-removal'), 'published', now() - interval '19 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'chto-delat-s-plesenyu-na-stene' or (topic = 'mold-dampness' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Сырость на стене (רטיבות) в Израиле встречается очень часто, особенно зимой. Сначала нужно понять причину, иначе плесень вернётся.

Основные причины:

- конденсат: в квартире влажно, мало проветривания, бельё сушится внутри;
- протечка трубы в стене или у соседей сверху;
- протекает крыша или внешняя стена, нет гидроизоляции.

Что можно сделать самим: проветривать каждый день, включать вытяжку в ванной, поставить осушитель воздуха, обработать пятна специальным средством от плесени. Если пятно растёт после дождя или рядом с трубами, нужен мастер по гидроизоляции (איטום) или сантехник с прибором для поиска протечек.

Если вы снимаете квартиру, сообщите владельцу письменно: устранение протечек и гидроизоляция по закону обычно его ответственность. Не закрашивайте плесень без обработки: через месяц она проступит снова.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-metaplim-bertivut-bakir', 'he', 'mold-dampness', 'home', $qa$איך מטפלים ברטיבות ועובש בקיר?$qa$,
    (select code from public.categories where code = 'mold-removal'), 'published', now() - interval '20 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-metaplim-bertivut-bakir' or (topic = 'mold-dampness' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$רטיבות בקירות נפוצה מאוד בישראל, במיוחד בחורף. קודם צריך להבין את הסיבה, אחרת העובש יחזור.

הסיבות העיקריות:

- עיבוי: לחות גבוהה בבית, מעט אוורור, ייבוש כביסה בפנים;
- נזילה בצנרת בקיר או אצל השכנים מלמעלה;
- גג או קיר חיצוני דולפים, אין איטום.

מה אפשר לעשות לבד: לאוורר כל יום, להפעיל מאוורר בחדר הרחצה, להשתמש במסיר לחות ולטפל בכתמים בחומר נגד עובש. אם הכתם גדל אחרי גשם או ליד צנרת, צריך איש איטום או אינסטלטור עם מכשיר לאיתור נזילות.

אם אתם שוכרים דירה, הודיעו לבעל הדירה בכתב: תיקון נזילות ואיטום הם בדרך כלל באחריותו לפי החוק. אל תצבעו מעל עובש בלי טיפול: תוך חודש הוא יחזור.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-pokraska-kvartiry', 'ru', 'apartment-painting', 'home', $qa$Сколько стоит покраска квартиры в Израиле?$qa$,
    (select code from public.categories where code = 'painting'), 'published', now() - interval '21 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-pokraska-kvartiry' or (topic = 'apartment-painting' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Покраска 4-комнатной квартиры (стены и потолки, обычная пластиковая краска) стоит в среднем 4 500–5 300 ₪ с НДС, по данным израильских прайс-листов на 2025–2026 годы. 3-комнатная обычно дешевле, 5-комнатная дороже.

Что влияет на цену:

- нужно ли шпаклевать и исправлять трещины;
- есть ли пятна сырости или плесени: их сначала обрабатывают;
- цвет: смена светлого на тёмный и наоборот требует больше слоёв;
- пустая квартира или с мебелью;
- материалы входят в цену или покупаются отдельно.

Попросите у маляра письменное предложение: какая краска, сколько слоёв, сколько дней займёт работа и кто убирает после. Сравните хотя бы двух-трёх мастеров, а перед выбором посмотрите фото их работ.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ola-tzviat-dira', 'he', 'apartment-painting', 'home', $qa$כמה עולה צביעת דירה?$qa$,
    (select code from public.categories where code = 'painting'), 'published', now() - interval '22 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ola-tzviat-dira' or (topic = 'apartment-painting' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$צביעת דירת 4 חדרים (קירות ותקרות, צבע פלסטי רגיל) עולה בממוצע 4,500–5,300 ₪ כולל מע״מ, לפי מחירונים ישראליים לשנים 2025–2026. דירת 3 חדרים בדרך כלל זולה יותר, 5 חדרים יקרה יותר.

מה משפיע על המחיר:

- האם צריך שפכטל ותיקון סדקים;
- האם יש כתמי רטיבות או עובש שצריך לטפל בהם קודם;
- צבע: מעבר מבהיר לכהה או להפך דורש יותר שכבות;
- דירה ריקה או עם רהיטים;
- האם החומרים כלולים במחיר.

בקשו מהצבע הצעה כתובה: איזה צבע, כמה שכבות, כמה ימים ומי מנקה בסוף. השוו לפחות שניים-שלושה בעלי מקצוע וראו תמונות של עבודות קודמות.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kto-platit-za-remont-v-semnoy-kvartire', 'ru', 'rental-repairs', 'home', $qa$Кто платит за ремонт в съёмной квартире: хозяин или жилец?$qa$,
    (select code from public.categories where code = 'handyman'), 'published', now() - interval '23 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kto-platit-za-remont-v-semnoy-kvartire' or (topic = 'rental-repairs' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$По израильскому закону о справедливой аренде (חוק שכירות הוגנת) владелец обязан исправлять неисправности, которые мешают нормально жить в квартире. Это поломки бойлера, протечки, проблемы с электричеством, сантехникой и т.д.

Сроки по закону:

- срочная поломка, без которой жить невозможно: до 3 дней после вашего сообщения;
- обычная неисправность: до 30 дней.

Жилец платит, если поломка произошла по его вине или от неправильного использования, а также за мелкий текущий уход (например, лампочки, чистку фильтров), если в договоре не сказано иначе.

Советы: сообщайте о поломке письменно (WhatsApp или email подходят), сфотографируйте проблему. Если владелец не отвечает, а поломка срочная, прочитайте договор и закон, прежде чем вызывать мастера за свой счёт. Это общая информация, а не юридическая консультация.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'mi-meshalem-al-tikunim-bedira-schura', 'he', 'rental-repairs', 'home', $qa$מי משלם על תיקונים בדירה שכורה: המשכיר או השוכר?$qa$,
    (select code from public.categories where code = 'handyman'), 'published', now() - interval '24 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'mi-meshalem-al-tikunim-bedira-schura' or (topic = 'rental-repairs' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$לפי חוק שכירות הוגנת, המשכיר חייב לתקן תקלות שפוגעות בשימוש הסביר בדירה: דוד, נזילות, חשמל, אינסטלציה וכדומה.

הזמנים לפי החוק:

- תקלה דחופה שבלעדיה אי אפשר לגור בדירה: עד 3 ימים מההודעה;
- תקלה רגילה: עד 30 יום.

השוכר משלם אם התקלה נגרמה באשמתו או משימוש לא סביר, וגם על תחזוקה שוטפת קטנה (נורות, ניקוי פילטרים), אם בחוזה לא נקבע אחרת.

טיפים: הודיעו על התקלה בכתב (וואטסאפ או מייל מתאימים) וצלמו אותה. אם המשכיר לא עונה והתקלה דחופה, קראו את החוזה ואת החוק לפני שאתם מזמינים בעל מקצוע על חשבונכם. זה מידע כללי ולא ייעוץ משפטי.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-vskryt-dver-slesar', 'ru', 'locksmith-price', 'home', $qa$Сколько стоит слесарь, чтобы открыть дверь или поменять замок?$qa$,
    (select code from public.categories where code = 'locksmith'), 'published', now() - interval '25 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-vskryt-dver-slesar' or (topic = 'locksmith-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Ориентиры по израильским прайс-листам на 2025–2026 годы (с НДС, в рабочее время):

- выезд слесаря (מנעולן): 250–350 ₪
- открыть захлопнувшуюся дверь: 280–450 ₪
- вскрыть входную дверь (не стальную): 300–500 ₪
- замена цилиндра на деревянной двери: 280–450 ₪
- замена цилиндра на стальной двери: 350–550 ₪
- цилиндр с защитой от копирования ключа: 650–1 000 ₪

Ночью, в шабат и праздники цена обычно в 1,5–2 раза выше.

Совет: если дверь просто захлопнулась, скажите об этом по телефону. Её часто можно открыть без поломки замка, и это дешевле. Слесарь вправе попросить документ, что вы живёте по этому адресу, это нормальная практика. Договоритесь о цене до начала работы.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-manolan', 'he', 'locksmith-price', 'home', $qa$כמה עולה מנעולן לפתיחת דלת או החלפת מנעול?$qa$,
    (select code from public.categories where code = 'locksmith'), 'published', now() - interval '26 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-manolan' or (topic = 'locksmith-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$מחירים משוערים לפי מחירונים ישראליים לשנים 2025–2026 (כולל מע״מ, בשעות העבודה):

- ביקור מנעולן: 250–350 ₪
- פתיחת דלת שנטרקה: 280–450 ₪
- פריצת דלת כניסה (לא פלדה): 300–500 ₪
- החלפת צילינדר בדלת עץ: 280–450 ₪
- החלפת צילינדר בדלת פלדה: 350–550 ₪
- צילינדר נגד העתקה: 650–1,000 ₪

בלילה, בשבת ובחג המחיר בדרך כלל גבוה פי 1.5 עד 2.

טיפ: אם הדלת רק נטרקה, אמרו את זה בטלפון. הרבה פעמים אפשר לפתוח בלי לשבור את המנעול, וזה זול יותר. מנעולן רשאי לבקש מסמך שאתם גרים בכתובת, זה נוהל רגיל. סכמו על המחיר לפני תחילת העבודה.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-perevozka-kvartiry', 'ru', 'moving-price', 'home', $qa$Сколько стоит перевозка квартиры (ховала) в Израиле?$qa$,
    (select code from public.categories where code = 'moving'), 'published', now() - interval '27 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-perevozka-kvartiry' or (topic = 'moving-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Перевозка 3–4-комнатной квартиры внутри одного города стоит в среднем 2 600–3 300 ₪ с НДС, по данным израильских прайс-листов на 2025–2026 годы. Обычно это цена без разборки и сборки мебели.

Что увеличивает цену:

- много вещей и коробок, нужен большой грузовик;
- тяжёлая или крупная мебель, которую надо разбирать;
- высокий этаж без лифта, грузовик нельзя поставить близко ко входу;
- переезд в другой город: считают по расстоянию и времени.

Упаковка вещей, разборка и сборка шкафов и кроватей обычно оплачиваются отдельно.

Как сэкономить: заранее разберите и упакуйте часть вещей сами, выбросите ненужное, выберите день в середине месяца (конец и начало месяца самые загруженные). Попросите у перевозчиков письменную цену после осмотра или видео квартиры и уточните, есть ли страховка.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ola-hovalat-dira', 'he', 'moving-price', 'home', $qa$כמה עולה הובלת דירה?$qa$,
    (select code from public.categories where code = 'moving'), 'published', now() - interval '28 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ola-hovalat-dira' or (topic = 'moving-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$הובלת דירת 3–4 חדרים בתוך אותה עיר עולה בממוצע 2,600–3,300 ₪ כולל מע״מ, לפי מחירונים ישראליים לשנים 2025–2026. בדרך כלל זה מחיר בלי פירוק והרכבה של רהיטים.

מה מייקר:

- הרבה תכולה וקרטונים, צריך משאית גדולה;
- רהיטים כבדים או גדולים שצריך לפרק;
- קומה גבוהה בלי מעלית, אי אפשר להעמיד משאית קרוב לכניסה;
- מעבר לעיר אחרת: מחשבים לפי מרחק וזמן.

אריזה, פירוק והרכבה של ארונות ומיטות מתומחרים בדרך כלל בנפרד.

איך לחסוך: לפרק ולארוז חלק מהדברים לבד מראש, לזרוק מה שלא צריך, לבחור יום באמצע החודש (סוף ותחילת החודש הכי עמוסים). בקשו מחיר כתוב אחרי ביקור או סרטון של הדירה ושאלו אם יש ביטוח.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-uborka-posle-remonta', 'ru', 'post-renovation-cleaning', 'home', $qa$Сколько стоит уборка квартиры после ремонта?$qa$,
    (select code from public.categories where code = 'post-renovation-cleaning'), 'published', now() - interval '29 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-uborka-posle-remonta' or (topic = 'post-renovation-cleaning' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$По данным израильских прайс-листов (ноябрь 2025), уборка после ремонта стоит примерно:

- 3 комнаты: 1 300–2 900 ₪
- 4 комнаты: 1 600–3 300 ₪
- 5 комнат: 2 100–3 900 ₪

Разброс большой, потому что всё зависит от объёма ремонта. После полного ремонта пыли и строительного мусора гораздо больше, чем после ремонта одной ванной. Много окон или стеклянных стен добавляют до 20% к цене, а полировка пола оплачивается отдельно.

Что обычно входит: удаление строительной пыли со всех поверхностей, мытьё окон и рам, отмывание пятен краски и клея с пола и плитки, чистка кухни и санузлов.

Уточните, вывозят ли строительный мусор: это часто отдельная услуга. Лучше попросить фото или видео квартиры, чтобы получить точную цену.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-nikayon-acharei-shiputz', 'he', 'post-renovation-cleaning', 'home', $qa$כמה עולה ניקיון דירה אחרי שיפוץ?$qa$,
    (select code from public.categories where code = 'post-renovation-cleaning'), 'published', now() - interval '30 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-nikayon-acharei-shiputz' or (topic = 'post-renovation-cleaning' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$לפי מחירונים ישראליים (נובמבר 2025), ניקיון אחרי שיפוץ עולה בערך:

- 3 חדרים: 1,300–2,900 ₪
- 4 חדרים: 1,600–3,300 ₪
- 5 חדרים: 2,100–3,900 ₪

הטווח רחב כי הכול תלוי בהיקף השיפוץ. אחרי שיפוץ מלא יש הרבה יותר אבק ופסולת מאשר אחרי שיפוץ של חדר רחצה אחד. הרבה חלונות או קירות זכוכית מוסיפים עד 20% למחיר, ופוליש לרצפה מתומחר בנפרד.

מה בדרך כלל כלול: הסרת אבק בנייה מכל המשטחים, ניקוי חלונות ומסגרות, ניקוי כתמי צבע ודבק מהרצפה ומהאריחים, ניקוי המטבח וחדרי הרחצה.

שאלו אם פינוי פסולת בניין כלול: לרוב זה שירות נפרד. כדאי לשלוח תמונות או סרטון של הדירה כדי לקבל מחיר מדויק.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-vybrat-mastera-i-ne-oshibitsya', 'ru', 'choose-master', 'home', $qa$Как выбрать хорошего мастера и не нарваться на халтуру?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '31 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-vybrat-mastera-i-ne-oshibitsya' or (topic = 'choose-master' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Несколько простых правил, которые помогают в Израиле с любым мастером: от сантехника до маникюра.

- Смотрите реальные фото работ. Хороший мастер охотно показывает, что он уже делал.
- Договаривайтесь о цене заранее и письменно, хотя бы в WhatsApp: что входит, сколько стоят материалы, сколько займёт работа.
- Для электрики, газа и строительных работ спросите лицензию или регистрацию и проверьте её.
- Не платите всё вперёд. Для крупных работ нормальная схема: небольшой аванс и оплата по этапам.
- Просите кабалу или хешбонит. Мастер, который работает официально, её выдаёт.
- Сравните 2–3 предложения. Слишком низкая цена часто означает дешёвые материалы или доплаты потом.

На Mesto у каждого мастера есть страница с фото работ, ценами и районом работы, а писать можно напрямую. Это помогает сравнить мастеров до звонка.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-bochrim-baal-miktzoa-amin', 'he', 'choose-master', 'home', $qa$איך בוחרים בעל מקצוע אמין ולא נופלים על עבודה גרועה?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '32 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-bochrim-baal-miktzoa-amin' or (topic = 'choose-master' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$כמה כללים פשוטים שעוזרים בישראל עם כל בעל מקצוע: מאינסטלטור ועד מניקוריסטית.

- הסתכלו על תמונות עבודות אמיתיות. בעל מקצוע טוב שמח להראות מה כבר עשה.
- סכמו על המחיר מראש ובכתב, לפחות בוואטסאפ: מה כלול, כמה עולים החומרים, כמה זמן ייקח.
- בחשמל, גז ועבודות בנייה בקשו רישיון או רישום ובדקו אותו.
- אל תשלמו הכול מראש. בעבודות גדולות מקובל: מקדמה קטנה ותשלום לפי שלבים.
- בקשו קבלה או חשבונית. מי שעובד מסודר נותן אותה.
- השוו 2–3 הצעות. מחיר נמוך מדי אומר הרבה פעמים חומרים זולים או תוספות בהמשך.

ב-Mesto לכל בעל מקצוע יש עמוד עם תמונות עבודות, מחירים ואזור עבודה, ואפשר לפנות ישירות. כך קל להשוות לפני שמתקשרים.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'manualnyy-terapevt-ili-fizioterapevt', 'ru', 'chiro-or-physio', 'health', $qa$Мануальный терапевт или физиотерапевт: к кому идти при болях в спине?$qa$,
    (select code from public.categories where code = 'manual-therapy'), 'published', now() - interval '33 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'manualnyy-terapevt-ili-fizioterapevt' or (topic = 'chiro-or-physio' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Это разные специалисты, и выбор зависит от проблемы.

Физиотерапевт (פיזיותרפיסט) работает через упражнения, укрепление мышц, восстановление после травм и операций. Профессия лицензируется Министерством здравоохранения. Курс физиотерапии можно получить через больничную кассу по направлению врача.

Мануальный терапевт или кайропрактор работает руками с суставами и позвоночником. Это может быстро облегчить некоторые виды боли, но обычно оплачивается частно.

Когда сначала нужно к врачу:

- боль после падения или травмы;
- онемение, слабость в ноге или руке;
- боль с температурой или резкой потерей веса;
- боль не проходит больше нескольких недель.

Во многих случаях хорошо работает сочетание: снять острую боль, а потом укреплять мышцы упражнениями, чтобы боль не вернулась. Это общая информация, а не медицинская консультация.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kiropraktor-o-fizioterapist', 'he', 'chiro-or-physio', 'health', $qa$כירופרקט או פיזיותרפיסט: למי ללכת עם כאב גב?$qa$,
    (select code from public.categories where code = 'manual-therapy'), 'published', now() - interval '34 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kiropraktor-o-fizioterapist' or (topic = 'chiro-or-physio' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$אלה מקצועות שונים, והבחירה תלויה בבעיה.

פיזיותרפיסט עובד עם תרגילים, חיזוק שרירים ושיקום אחרי פציעות וניתוחים. המקצוע מוסדר ברישיון של משרד הבריאות. אפשר לקבל סדרת פיזיותרפיה דרך קופת החולים עם הפניה מרופא.

מטפל מנואלי או כירופרקט עובד בידיים על המפרקים ועמוד השדרה. זה יכול להקל מהר על חלק מסוגי הכאב, אבל בדרך כלל משלמים באופן פרטי.

מתי קודם לרופא:

- כאב אחרי נפילה או פציעה;
- נימול או חולשה ביד או ברגל;
- כאב עם חום או ירידה חדה במשקל;
- כאב שלא עובר כמה שבועות.

במקרים רבים עובד שילוב: להקל על הכאב החריף ואחר כך לחזק את השרירים בתרגילים כדי שהכאב לא יחזור. זה מידע כללי ולא ייעוץ רפואי.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'pokryvaet-li-bolnichnaya-kassa-fizioterapiyu', 'ru', 'kupat-holim-physio', 'health', $qa$Покрывает ли больничная касса физиотерапию и массаж?$qa$,
    (select code from public.categories where code = 'physiotherapy'), 'published', now() - interval '35 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'pokryvaet-li-bolnichnaya-kassa-fizioterapiyu' or (topic = 'kupat-holim-physio' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Физиотерапия входит в государственную корзину медицинских услуг. Чтобы получить её через больничную кассу (קופת חולים), нужно направление от семейного врача или специалиста. За каждое занятие обычно платят небольшую доплату (השתתפות עצמית), а ждать очереди иногда приходится несколько недель.

Массаж в базовую корзину обычно не входит. Частично его могут покрывать дополнительные страховки кассы (שב״ן, например «Мушлам» в Клалит или «Маген Захав» в Маккаби) или частные страховки, с ограничением числа сеансов в год.

Что сделать:

- спросите у врача направление и узнайте в приложении вашей кассы, какие клиники доступны;
- проверьте условия своей дополнительной страховки: там бывают скидки на альтернативную медицину;
- если очередь длинная, многие идут к частному физиотерапевту, это быстрее, но платно.

Условия разных касс и страховок отличаются, поэтому уточняйте у своей кассы.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'haim-kupat-cholim-mechasa-fizioterapia', 'he', 'kupat-holim-physio', 'health', $qa$האם קופת חולים מכסה פיזיותרפיה ועיסוי?$qa$,
    (select code from public.categories where code = 'physiotherapy'), 'published', now() - interval '36 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'haim-kupat-cholim-mechasa-fizioterapia' or (topic = 'kupat-holim-physio' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$פיזיותרפיה כלולה בסל הבריאות. כדי לקבל אותה דרך קופת החולים צריך הפניה מרופא המשפחה או ממומחה. על כל טיפול משלמים בדרך כלל השתתפות עצמית קטנה, ולפעמים מחכים לתור כמה שבועות.

עיסוי בדרך כלל לא כלול בסל הבסיסי. ביטוחים משלימים של הקופות (למשל «מושלם» בכללית או «מגן זהב» במכבי) או ביטוחים פרטיים מכסים לפעמים חלק ממנו, עם מגבלה על מספר הטיפולים בשנה.

מה לעשות:

- בקשו הפניה מהרופא ובדקו באפליקציה של הקופה אילו מכונים זמינים;
- בדקו את תנאי הביטוח המשלים שלכם: יש שם לפעמים הנחות על רפואה משלימה;
- אם התור ארוך, רבים הולכים לפיזיותרפיסט פרטי, מהר יותר אבל בתשלום.

התנאים שונים בין הקופות והביטוחים, לכן כדאי לבדוק מול הקופה שלכם.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-repetitor-po-matematike', 'ru', 'math-tutor-price', 'kids', $qa$Сколько стоит репетитор по математике к багруту?$qa$,
    (select code from public.categories where code = 'math-tutoring'), 'published', now() - interval '37 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-repetitor-po-matematike' or (topic = 'math-tutor-price' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Частный урок математики в Израиле обычно стоит от 100 до 200 ₪ за 45–60 минут. Цена зависит от уровня (3, 4 или 5 единиц), опыта преподавателя и формата: дома у ученика, у преподавателя или онлайн.

Ориентиры:

- помощь со школьной программой: обычно ближе к нижней границе;
- подготовка к багруту на 5 единиц: чаще 150–200 ₪ за урок;
- пакеты из нескольких уроков и двойные уроки обычно дешевле в пересчёте на час;
- онлайн-уроки иногда дешевле очных.

Как выбрать: попросите пробный урок, спросите, с какими уровнями багрута преподаватель работает и какие результаты были у учеников. Для русскоязычных семей удобно, когда преподаватель объясняет по-русски, а термины даёт на иврите, как будет на экзамене.

Начинать подготовку лучше за несколько месяцев до экзамена, а не за пару недель.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-more-prati-lematematika', 'he', 'math-tutor-price', 'kids', $qa$כמה עולה מורה פרטי למתמטיקה לבגרות?$qa$,
    (select code from public.categories where code = 'math-tutoring'), 'published', now() - interval '38 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-more-prati-lematematika' or (topic = 'math-tutor-price' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$שיעור פרטי במתמטיקה בישראל עולה בדרך כלל 100–200 ₪ ל-45–60 דקות. המחיר תלוי ברמה (3, 4 או 5 יחידות), בניסיון המורה ובפורמט: בבית התלמיד, אצל המורה או אונליין.

טווחים משוערים:

- עזרה בחומר בית הספר: בדרך כלל בצד הנמוך של הטווח;
- הכנה לבגרות 5 יחידות: לרוב 150–200 ₪ לשיעור;
- חבילות שיעורים ושיעורים כפולים יוצאים בדרך כלל זולים יותר לשעה;
- שיעורים אונליין לפעמים זולים יותר.

איך בוחרים: בקשו שיעור ניסיון, שאלו עם אילו רמות בגרות המורה עובד ומה היו התוצאות של תלמידים קודמים. למשפחות דוברות רוסית נוח כשהמורה מסביר ברוסית ונותן את המונחים בעברית, כמו בבחינה.

עדיף להתחיל להתכונן כמה חודשים לפני הבחינה ולא שבועיים לפני.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-vzroslomu-vyuchit-ivrit', 'ru', 'learn-hebrew', 'kids', $qa$Как взрослому выучить иврит: ульпан или частный учитель?$qa$,
    (select code from public.categories where code = 'hebrew-lessons'), 'published', now() - interval '39 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-vzroslomu-vyuchit-ivrit' or (topic = 'learn-hebrew' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$У каждого варианта свои плюсы, и многие их совмещают.

Ульпан:

- новые репатрианты имеют право на бесплатный ульпан (уровень алеф) от государства;
- есть группа, регулярность и разговорная практика;
- но темп общий, и не всегда удобное время.

Частный учитель:

- занятия под ваши цели: работа, разговор, экзамен, документы;
- гибкое время, можно онлайн;
- платно, обычно дороже за час, чем групповые курсы.

Что помогает быстрее заговорить: каждый день хотя бы 15–20 минут, говорить с людьми даже с ошибками, смотреть израильские сериалы с субтитрами, учить фразы, которые нужны в вашей жизни (врач, банк, работа).

Хороший вариант: пройти ульпан ради базы, а потом добрать разговорную практику или профессиональную лексику с частным учителем.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'ulpan-o-more-prati-leivrit', 'he', 'learn-hebrew', 'kids', $qa$איך מבוגר לומד עברית: אולפן או מורה פרטי?$qa$,
    (select code from public.categories where code = 'hebrew-lessons'), 'published', now() - interval '40 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'ulpan-o-more-prati-leivrit' or (topic = 'learn-hebrew' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$לכל אפשרות יש יתרונות, ורבים משלבים ביניהן.

אולפן:

- עולים חדשים זכאים לאולפן חינם מהמדינה (אולפן א׳);
- יש קבוצה, קביעות ותרגול דיבור;
- אבל הקצב משותף והשעות לא תמיד נוחות.

מורה פרטי:

- שיעורים לפי המטרות שלך: עבודה, דיבור, בחינה, מסמכים;
- שעות גמישות, אפשר אונליין;
- בתשלום, ובדרך כלל יקר יותר לשעה מקורס קבוצתי.

מה עוזר להתחיל לדבר מהר: לפחות 15–20 דקות בכל יום, לדבר עם אנשים גם עם טעויות, לצפות בסדרות ישראליות עם כתוביות וללמוד משפטים שצריך בחיים (רופא, בנק, עבודה).

אפשרות טובה: אולפן בשביל הבסיס, ואחר כך תרגול דיבור או אוצר מילים מקצועי עם מורה פרטי.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-platyat-bebisitteru-v-chas', 'ru', 'babysitter-rate', 'kids', $qa$Сколько платят бебиситтеру в час в Израиле?$qa$,
    (select code from public.categories where code = 'babysitting'), 'published', now() - interval '41 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-platyat-bebisitteru-v-chas' or (topic = 'babysitter-rate' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Ставка сильно зависит от города и опыта. По данным израильской прессы (ynet, 2025):

- Тель-Авив, опытная взрослая няня: 60–70 ₪ в час; подростки 25–35 ₪;
- большие города и центр: около 50 ₪ для взрослых, около 30 ₪ для подростков;
- север и юг: в среднем 25–35 ₪, опытные до 40 ₪;
- постоянная няня на полный день: обычно от 65 ₪ в час и выше.

Что ещё влияет: количество детей, поздние часы и выходные, нужно ли кормить, купать, забирать из сада, говорит ли няня на нужном языке.

Перед первым разом договоритесь о ставке, минимальном количестве часов и о том, кто платит за такси поздно вечером. Если няня работает у вас постоянно, по израильскому закону она считается работником со всеми правами.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-meshalmim-lebebisiter-lesha', 'he', 'babysitter-rate', 'kids', $qa$כמה משלמים לבייביסיטר לשעה?$qa$,
    (select code from public.categories where code = 'babysitting'), 'published', now() - interval '42 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-meshalmim-lebebisiter-lesha' or (topic = 'babysitter-rate' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$התעריף תלוי מאוד בעיר ובניסיון. לפי העיתונות הישראלית (ynet, 2025):

- תל אביב, בייביסיטר בוגרת ומנוסה: 60–70 ₪ לשעה; בני נוער 25–35 ₪;
- ערים גדולות ומרכז: כ-50 ₪ למבוגרים, כ-30 ₪ לבני נוער;
- צפון ודרום: בממוצע 25–35 ₪, מנוסות עד 40 ₪;
- מטפלת קבועה ליום מלא: בדרך כלל מ-65 ₪ לשעה ומעלה.

מה עוד משפיע: מספר הילדים, שעות מאוחרות וסופי שבוע, האם צריך להאכיל, לרחוץ, לאסוף מהגן, ובאיזו שפה הבייביסיטר מדברת.

לפני הפעם הראשונה סכמו על התעריף, מינימום שעות ומי משלם על מונית בשעה מאוחרת. אם הבייביסיטר עובדת אצלכם באופן קבוע, לפי החוק היא נחשבת עובדת עם כל הזכויות.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-fotograf-na-bar-mitsvu', 'ru', 'event-photographer', 'events', $qa$Сколько стоит фотограф на бар-мицву или свадьбу?$qa$,
    (select code from public.categories where code = 'event-photography'), 'published', now() - interval '43 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-fotograf-na-bar-mitsvu' or (topic = 'event-photographer' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Цена зависит от длительности съёмки, количества фотографов, видео и того, что вы получаете в итоге. Обычно фотографы предлагают пакеты:

- бар- или бат-мицва, несколько часов съёмки, только фото: от нескольких тысяч шекелей;
- свадьба, полный день, фото и видео, альбом: заметно дороже, часто вдвое и больше;
- отдельно оплачиваются: второй фотограф, дрон, печатный альбом, срочная обработка.

Что спросить до подписания договора:

- сколько часов съёмки входит и сколько стоит лишний час;
- сколько обработанных фото вы получите и через сколько недель;
- можно ли посмотреть полные съёмки целого мероприятия, а не только лучшие кадры;
- нужен ли залог и что будет при переносе даты.

Хороших фотографов на популярные даты бронируют за несколько месяцев. Попросите прайс у 2–3 фотографов и сравните, что именно входит в пакет.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ole-tzalam-lebar-mitzva', 'he', 'event-photographer', 'events', $qa$כמה עולה צלם לבר מצווה או לחתונה?$qa$,
    (select code from public.categories where code = 'event-photography'), 'published', now() - interval '44 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ole-tzalam-lebar-mitzva' or (topic = 'event-photographer' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$המחיר תלוי במשך הצילום, במספר הצלמים, בווידאו ובמה שמקבלים בסוף. רוב הצלמים מציעים חבילות:

- בר או בת מצווה, כמה שעות צילום, סטילס בלבד: מכמה אלפי שקלים;
- חתונה, יום מלא, סטילס ווידאו ואלבום: יקר משמעותית, הרבה פעמים פי שניים ויותר;
- בתשלום נוסף: צלם שני, רחפן, אלבום מודפס, עריכה מהירה.

מה לשאול לפני חתימה על חוזה:

- כמה שעות צילום כלולות וכמה עולה שעה נוספת;
- כמה תמונות ערוכות תקבלו ותוך כמה שבועות;
- האם אפשר לראות צילום מלא של אירוע שלם, לא רק את התמונות הכי טובות;
- האם צריך מקדמה ומה קורה אם התאריך זז.

צלמים טובים בתאריכים מבוקשים נסגרים חודשים מראש. בקשו מחיר משניים-שלושה צלמים והשוו מה בדיוק כלול בחבילה.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-tort-na-zakaz', 'ru', 'custom-cake', 'events', $qa$Сколько стоит торт на заказ в Израиле?$qa$,
    (select code from public.categories where code = 'cakes-desserts'), 'published', now() - interval '45 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-tort-na-zakaz' or (topic = 'custom-cake' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Домашние кондитеры в Израиле обычно считают торт за килограмм или за размер. Цена зависит от начинки, декора и сложности:

- простой торт с кремом и минимальным декором: дешевле всего;
- торт с фигурками, сахарными цветами, несколькими ярусами: заметно дороже;
- капкейки, кейк-попсы и сладкий стол считаются отдельно.

Что влияет на цену: начинка (ягоды и орехи дороже), мастика или крем, кашрут (кошерная кухня у кондитера стоит дороже), доставка.

Советы:

- заказывайте хотя бы за 1–2 недели, к праздникам раньше;
- скажите, сколько будет гостей: кондитер подскажет вес;
- предупредите об аллергиях и о том, нужен ли кашрут;
- уточните, как хранить торт и когда его забирать.

Посмотрите фото работ кондитера и попросите точную цену по вашей идее: по одной фотографии торта из интернета цена может отличаться в разы.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ola-uga-meutzevet', 'he', 'custom-cake', 'events', $qa$כמה עולה עוגה מעוצבת בהזמנה?$qa$,
    (select code from public.categories where code = 'cakes-desserts'), 'published', now() - interval '46 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ola-uga-meutzevet' or (topic = 'custom-cake' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$קונדיטוריות ביתיות בישראל מתמחרות בדרך כלל עוגה לפי קילו או לפי גודל. המחיר תלוי במילוי, בעיצוב ובמורכבות:

- עוגה פשוטה עם קרם ומעט עיצוב: הכי זולה;
- עוגה עם דמויות, פרחי סוכר או כמה קומות: יקרה משמעותית;
- קאפקייקס, קייק פופס ושולחן מתוקים מתומחרים בנפרד.

מה משפיע על המחיר: המילוי (פירות יער ואגוזים יקרים יותר), בצק סוכר או קרם, כשרות (מטבח כשר אצל הקונדיטורית מייקר), משלוח.

טיפים:

- הזמינו לפחות שבוע-שבועיים מראש, לפני חגים מוקדם יותר;
- ספרו כמה אורחים יהיו: הקונדיטורית תמליץ על משקל;
- עדכנו על אלרגיות ועל צורך בכשרות;
- שאלו איך לשמור את העוגה ומתי לאסוף.

ראו תמונות עבודות ובקשו מחיר מדויק לפי הרעיון שלכם: לפי תמונה של עוגה מהאינטרנט המחיר יכול להשתנות מאוד.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'skolko-stoit-gruming-sobaki', 'ru', 'dog-grooming', 'pets', $qa$Сколько стоит груминг собаки в Израиле?$qa$,
    (select code from public.categories where code = 'pet-grooming'), 'published', now() - interval '47 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'skolko-stoit-gruming-sobaki' or (topic = 'dog-grooming' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Цена зависит прежде всего от размера и породы собаки и от состояния шерсти:

- маленькие собаки (той-пудель, шпиц, йорк): дешевле всего;
- средние породы: дороже;
- крупные и длинношёрстные собаки, а также запущенная, свалявшаяся шерсть: самая высокая цена;
- выезд грумера на дом или работа в мобильном фургоне обычно стоит больше, чем в салоне.

Что обычно входит в полный груминг: мытьё, сушка, стрижка, стрижка когтей, чистка ушей. Уточните это заранее, иногда цену называют только за стрижку.

Как часто: длинношёрстным породам обычно нужен груминг раз в 4–8 недель. В израильскую жару не стоит брить «под ноль» породы с двойной шерстью (хаски, шпиц): шерсть защищает их от перегрева.

Попросите у грумера цену для вашей породы и спросите, работает ли он с нервными собаками.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kama-ola-tisporet-lekelev', 'he', 'dog-grooming', 'pets', $qa$כמה עולה תספורת לכלב?$qa$,
    (select code from public.categories where code = 'pet-grooming'), 'published', now() - interval '48 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kama-ola-tisporet-lekelev' or (topic = 'dog-grooming' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$המחיר תלוי בעיקר בגודל ובגזע של הכלב ובמצב הפרווה:

- כלבים קטנים (טוי פודל, שפיץ, יורקשייר): הכי זול;
- גזעים בינוניים: יקר יותר;
- כלבים גדולים וארוכי שיער, או פרווה מוזנחת ומסובכת: המחיר הגבוה ביותר;
- ספר שמגיע הביתה או עובד בניידת יקר בדרך כלל מסלון.

מה כולל טיפוח מלא בדרך כלל: רחצה, ייבוש, תספורת, גזיזת ציפורניים וניקוי אוזניים. כדאי לברר מראש, לפעמים המחיר הוא רק על התספורת.

כל כמה זמן: לגזעים ארוכי שיער צריך טיפוח כל 4–8 שבועות. בחום הישראלי לא מגלחים עד הסוף גזעים עם פרווה כפולה (האסקי, שפיץ): הפרווה מגינה עליהם מפני התחממות.

בקשו מחיר לגזע שלכם ושאלו אם הספר עובד עם כלבים לחוצים.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-otkryt-osek-patur', 'ru', 'osek-patur', 'pros', $qa$Как открыть «осек патур» и работать официально?$qa$,
    (select code from public.categories where code = 'accounting'), 'published', now() - interval '49 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-otkryt-osek-patur' or (topic = 'osek-patur' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$«Осек патур» (עוסק פטור) — статус для небольшого бизнеса, который не начисляет НДС клиентам. Он подходит многим мастерам: маникюр, ремонт, уборка, репетиторство.

Главное условие — годовой оборот (не прибыль) не больше потолка. По данным израильских финансовых изданий, потолок на 2025 год — 120 000 ₪, на 2026 год — 122 833 ₪. Если оборот выше, нужно открывать «осек мурше».

Некоторые профессии не могут быть «осек патур» независимо от оборота: например, врачи, психологи, физиотерапевты, адвокаты, бухгалтеры, инженеры, архитекторы, переводчики.

Как открыть:

- онлайн на сайте Налогового управления (רשות המסים) с личным входом;
- заполнить заявление на открытие и приложить документы (удостоверение личности, банковскую справку, договор аренды, если работаете в арендованном месте);
- отдельно проверьте регистрацию в Битуах леуми.

После открытия нужно выдавать квитанции (кабалот) и раз в год подавать отчёт. Это общая информация, для своей ситуации посоветуйтесь с бухгалтером.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-potchim-osek-patur', 'he', 'osek-patur', 'pros', $qa$איך פותחים עוסק פטור ועובדים באופן מסודר?$qa$,
    (select code from public.categories where code = 'accounting'), 'published', now() - interval '50 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-potchim-osek-patur' or (topic = 'osek-patur' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$עוסק פטור הוא מעמד לעסק קטן שלא גובה מע״מ מהלקוחות. הוא מתאים להרבה בעלי מקצוע: מניקור, תיקונים, ניקיון, שיעורים פרטיים.

התנאי העיקרי: מחזור שנתי (לא רווח) עד התקרה. לפי פרסומים כלכליים בישראל, התקרה ל-2025 היא 120,000 ₪ ול-2026 היא 122,833 ₪. מעל זה צריך לפתוח עוסק מורשה.

חלק מהמקצועות לא יכולים להיות עוסק פטור בלי קשר למחזור: למשל רופאים, פסיכולוגים, פיזיותרפיסטים, עורכי דין, רואי חשבון, מהנדסים, אדריכלים ומתרגמים.

איך פותחים:

- אונליין באתר רשות המסים עם הזדהות אישית;
- ממלאים בקשה לפתיחת תיק ומצרפים מסמכים (תעודת זהות, אישור ניהול חשבון בנק, חוזה שכירות אם עובדים במקום שכור);
- בודקים בנפרד את הרישום בביטוח לאומי.

אחרי הפתיחה צריך להוציא קבלות ולהגיש דוח פעם בשנה. זה מידע כללי, למצב שלכם התייעצו עם רואה חשבון.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'kak-masteru-nayti-klientov-v-izraile', 'ru', 'find-clients', 'pros', $qa$Как мастеру найти клиентов в Израиле?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '51 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'kak-masteru-nayti-klientov-v-izraile' or (topic = 'find-clients' and locale = 'ru'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$Клиенты чаще всего приходят из трёх мест: рекомендации, поиск в интернете и соцсети. Работают все три, если делать это регулярно.

- Портфолио. Снимайте каждую работу при дневном свете, до и после. Это главное, на что смотрят клиенты.
- Страница в каталоге. На Mesto можно бесплатно создать страницу с фото, ценами, районом работы и графиком. Клиенты находят мастера по услуге и городу и пишут напрямую.
- Google. Профиль в Google Картах (Google Business Profile) с адресом или районом работы и отзывами заметно помогает в локальном поиске.
- Группы города в Facebook и Telegram. Делитесь полезными советами, а не только рекламой.
- Рекомендации. Просите довольных клиентов порекомендовать вас знакомым и оставить отзыв.
- Отвечайте быстро. Клиент часто пишет нескольким мастерам и выбирает того, кто ответил первым.

И ещё: отвечайте на вопросы клиентов в этом разделе. Ваш ответ появится рядом со ссылкой на вашу страницу.$qa$, 'published' from question;
with question as (
  insert into public.qa_questions(slug, locale, topic, section, title, category_code, status, published_at)
  select 'eich-baal-miktzoa-motze-lekochot', 'he', 'find-clients', 'pros', $qa$איך בעל מקצוע מוצא לקוחות בישראל?$qa$,
    (select code from public.categories where code = null), 'published', now() - interval '52 minutes'
  where not exists (select 1 from public.qa_questions where slug = 'eich-baal-miktzoa-motze-lekochot' or (topic = 'find-clients' and locale = 'he'))
  returning id
)
insert into public.qa_answers(question_id, author_kind, body, status)
select id, 'team', $qa$לקוחות מגיעים בעיקר משלושה מקומות: המלצות, חיפוש באינטרנט ורשתות חברתיות. כולם עובדים, אם עושים את זה באופן קבוע.

- תיק עבודות. צלמו כל עבודה באור יום, לפני ואחרי. זה הדבר הראשון שלקוחות מסתכלים עליו.
- עמוד בקטלוג. ב-Mesto אפשר לפתוח עמוד חינם עם תמונות, מחירים, אזור עבודה ושעות. לקוחות מוצאים בעל מקצוע לפי שירות ועיר ופונים ישירות.
- גוגל. פרופיל עסק בגוגל מפות עם אזור עבודה וביקורות עוזר מאוד בחיפוש מקומי.
- קבוצות העיר בפייסבוק ובטלגרם. שתפו טיפים מועילים, לא רק פרסומות.
- המלצות. בקשו מלקוחות מרוצים להמליץ עליכם ולהשאיר ביקורת.
- תענו מהר. לקוח פונה הרבה פעמים לכמה בעלי מקצוע ובוחר את מי שענה ראשון.

ועוד: ענו על שאלות של לקוחות במדור הזה. התשובה שלכם תופיע ליד קישור לעמוד שלכם.$qa$, 'published' from question;
commit;

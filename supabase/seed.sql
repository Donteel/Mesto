-- Reference data only. Safe to reuse in a new development environment.
-- Detailed service categories are installed by 20261028000300_service_categories.sql.
insert into public.cities(code, name_ru, name_he) values
  ('tel-aviv', 'Тель-Авив — Яффо', 'תל אביב–יפו'),
  ('jerusalem', 'Иерусалим', 'ירושלים'),
  ('haifa', 'Хайфа', 'חיפה'),
  ('ashdod', 'Ашдод', 'אשדוד'),
  ('ashkelon', 'Ашкелон', 'אשקלון'),
  ('beer-sheva', 'Беэр-Шева', 'באר שבע'),
  ('netanya', 'Нетания', 'נתניה'),
  ('bat-yam', 'Бат-Ям', 'בת ים'),
  ('rishon-lezion', 'Ришон-ле-Цион', 'ראשון לציון'),
  ('petah-tikva', 'Петах-Тиква', 'פתח תקווה')
on conflict (code) do update set name_ru = excluded.name_ru, name_he = excluded.name_he;

insert into public.categories(code, name_ru, name_he) values
  ('beauty', 'Красота и уход', 'יופי וטיפוח'),
  ('home-repair', 'Ремонт и помощь по дому', 'תיקונים ותחזוקת הבית'),
  ('cleaning', 'Уборка', 'ניקיון'),
  ('education', 'Обучение', 'לימודים'),
  ('fitness', 'Спорт и тренировки', 'ספורט ואימונים'),
  ('photography', 'Фото и видео', 'צילום ווידאו'),
  ('business', 'Услуги для бизнеса', 'שירותים לעסקים'),
  ('other', 'Другие услуги', 'שירותים נוספים')
on conflict (code) do update set name_ru = excluded.name_ru, name_he = excluded.name_he;

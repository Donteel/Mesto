-- Add reference entries without changing existing categories or profile choices.
insert into public.categories (code, name_ru, name_he)
values
  ('tattoo-removal', 'Удаление татуировок', 'הסרת קעקועים'),
  ('manual-therapy', 'Мануальная терапия', 'טיפול מנואלי')
on conflict (code) do nothing;

-- Hebrew name repeated the word "computers"; the usual word is "laptops".
update public.categories
set name_he = 'תיקון מחשבים ולפטופים'
where code = 'computer-repair' and name_he = 'תיקון מחשבים ומחשבים ניידים';

-- Two questions sat in the wrong section: finding a Russian-speaking master is
-- not about beauty, and a master's question about payment belongs to "pros".
-- Both language versions share a topic, so both move.
update public.qa_questions set section = 'other'
where section = 'beauty' and topic in (
  select topic from public.qa_questions
  where slug = 'kak-nayti-mastera-govoryashchego-po-russki' and topic is not null);
update public.qa_questions set section = 'pros'
where section <> 'pros' and (slug = 'ya-master-kak-proishodit-oplata-v-kakom-razmere'
  or topic in (select topic from public.qa_questions
    where slug = 'ya-master-kak-proishodit-oplata-v-kakom-razmere' and topic is not null));

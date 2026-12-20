-- Hebrew name repeated the word "computers"; the usual word is "laptops".
update public.categories
set name_he = 'תיקון מחשבים ולפטופים'
where code = 'computer-repair' and name_he = 'תיקון מחשבים ומחשבים ניידים';

-- Five narrower photography categories. Existing categories and the choices
-- masters already made stay as they are.
insert into public.categories (code, name_ru, name_he)
values
  ('food-photography', 'Фуд-фотография', 'צילום מזון'),
  ('interior-photography', 'Фотография интерьеров', 'צילום פנים'),
  ('jewelry-photography', 'Фотография ювелирных изделий', 'צילום תכשיטים'),
  ('product-photography', 'Предметная фотография', 'צילום מוצרים'),
  ('business-photography', 'Деловая фотография', 'צילום עסקי')
on conflict (code) do nothing;

-- Other words people type for these trades.
update public.categories c set search_terms = t.terms from (values
  ('food-photography', 'фудфотограф фотограф фотосъемка еды блюд меню ресторана צלם אוכל צלמת מזון food photographer'),
  ('interior-photography', 'фотограф интерьерный фотосъемка интерьера квартиры недвижимости צלם נדלן אדריכלות דירות interior photographer'),
  ('jewelry-photography', 'фотограф фотосъемка украшений ювелирки колец צלם תכשיטים jewelry photographer'),
  ('product-photography', 'фотограф предметный фотосъемка товаров каталог маркетплейс צלם מוצרים קטלוג product photographer'),
  ('business-photography', 'фотограф деловой портрет фотосъемка корпоративная צלם תדמית צילומי תדמית business photographer')
) as t(code, terms) where t.code = c.code and c.search_terms = '';

-- Flexible search for masters:
-- * services, their descriptions and captions of works are searchable too;
-- * every category carries other words people use for it («водопроводчик»,
--   «муж на час», «электрик» in Hebrew and English);
-- * words that only decorate a query («ищу хорошего … недорого») are ignored;
-- * masters whose name or category matches come before those who only mention
--   the word, masters serving the visitor's city come first among equals;
-- * a misspelled word can be replaced with the closest known one.

alter table public.categories add column search_terms text not null default ''
  check (length(search_terms) <= 1000);
-- Name and categories only: a match here means "this is their trade".
alter table public.published_profiles add column search_head text not null default '';

-- Lower case, ё as е, punctuation as single spaces, a space at both ends so
-- that '% тату%' means "a word starting with тату" («статуя» does not match).
create function public.catalog_search_text(value text) returns text
language sql immutable set search_path = '' as $$
  select ' ' || btrim(regexp_replace(translate(lower(value), 'ё', 'е'),
    '[[:space:].,;:!?()«»"„“”/|•–—-]+', ' ', 'g')) || ' ';
$$;
revoke all on function public.catalog_search_text(text) from public;
grant execute on function public.catalog_search_text(text) to anon, authenticated;

-- Words of a query that say what is wanted; all of them if nothing is left.
create function public.catalog_search_words(search_text text) returns text[]
language sql immutable set search_path = '' as $$
  with words as (
    select w, ord, w = any(array[
      'и','в','во','на','с','со','для','по','из','от','до','у','к','за','или','а','не','мне','нам',
      'ищу','ищем','найти','найдите','нужен','нужна','нужно','нужны','требуется','посоветуйте','подскажите',
      'хороший','хорошая','хорошего','хорошую','хорошие','лучший','лучшая','лучшие','опытный','опытная','опытного',
      'недорого','недорогой','недорогая','дешево','дешевый','срочно','быстро','рядом','качественно',
      'услуга','услуги','услуг','мастер','мастера','мастеров','специалист','специалиста','специалисты',
      'מחפש','מחפשת','מחפשים','צריך','צריכה','צריכים','דרוש','דרושה','טוב','טובה','מומלץ','מומלצת','זול','זולה','דחוף','של','עם',
      'the','a','for','in','need','good','best','cheap','near','me']) as filler
    from regexp_split_to_table(btrim(public.catalog_search_text(search_text)), '\s+') with ordinality as t(w, ord)
    where w <> '')
  select coalesce(array_agg(w order by ord) filter (where not filler), array_agg(w order by ord), '{}') from words;
$$;
revoke all on function public.catalog_search_words(text) from public;
grant execute on function public.catalog_search_words(text) to anon, authenticated;

-- One literal LIKE pattern per word (%, _ and \ escaped); Russian endings are
-- trimmed, short Russian words match only at the start of a word.
create or replace function public.catalog_search_patterns(search_text text) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(case when stem ~ '^[а-я]{1,4}$' then '% ' else '%' end
    || replace(replace(replace(stem, '\', '\\'), '%', '\%'), '_', '\_') || '%' order by ord), '{}')
  from (
    select ord, case when w ~ '^[а-я]{5,}$'
      then regexp_replace(w, '(ами|ями|ого|его|ому|ему|ыми|ими|ов|ев|ей|ам|ям|ах|ях|ой|ом|ые|ых|ая|ую|ий|а|я|ы|и|у|ю|е|о|ь)$', '')
      else w end as stem
    from unnest(public.catalog_search_words(search_text)) with ordinality as t(w, ord)) s;
$$;

-- What a master's page says, kept in sync by triggers.
create or replace function private.set_profile_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.search_head := public.catalog_search_text(new.display_name || ' ' || coalesce((
    select string_agg(concat_ws(' ', c.name_ru, c.name_he, c.code, c.search_terms), ' ')
    from public.categories c
    where c.code = new.category_code or c.code = any(new.extra_category_codes)), ''));
  new.search_document := new.search_head || public.catalog_search_text(concat_ws(' ',
    new.description, new.description_extra,
    (select string_agg(x.name || ' ' || x.description, ' ' order by x.position, x.id)
      from public.published_products x where x.profile_slug = new.slug),
    (select string_agg(w.caption, ' ' order by w.position, w.asset_id)
      from public.published_works w where w.profile_slug = new.slug and w.caption <> '')));
  return new;
end $$;
drop function private.profile_search_document(text, text, text);

drop trigger refresh_search_documents on public.categories;
create trigger refresh_search_documents after update of name_ru, name_he, search_terms on public.categories
  for each row execute function private.refresh_category_search_documents();

-- Services and works are replaced as a whole list, so refresh once a statement.
create function private.refresh_listed_search_documents() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.published_profiles p set display_name = p.display_name
    where p.slug in (select r.profile_slug from changed r);
  return null;
end $$;
revoke all on function private.refresh_listed_search_documents() from public, anon, authenticated;
create trigger refresh_search_added after insert on public.published_products
  referencing new table as changed for each statement execute function private.refresh_listed_search_documents();
create trigger refresh_search_changed after update on public.published_products
  referencing new table as changed for each statement execute function private.refresh_listed_search_documents();
create trigger refresh_search_removed after delete on public.published_products
  referencing old table as changed for each statement execute function private.refresh_listed_search_documents();
create trigger refresh_search_added after insert on public.published_works
  referencing new table as changed for each statement execute function private.refresh_listed_search_documents();
create trigger refresh_search_changed after update on public.published_works
  referencing new table as changed for each statement execute function private.refresh_listed_search_documents();
create trigger refresh_search_removed after delete on public.published_works
  referencing old table as changed for each statement execute function private.refresh_listed_search_documents();

-- Other words for a trade. Categories added later simply have none.
update public.categories c set search_terms = t.terms from (values
  ('plumbing', 'сантехника водопроводчик трубы унитаз смеситель кран раковина засор прочистка канализация протечка אינסטלטור אינסטלציה שרברב סתימה plumber'),
  ('electrical-services', 'электрика электромонтаж электромонтер проводка розетки освещение חשמלאי חשמל electrician'),
  ('handyman', 'муж на час домашний мастер мелкий ремонт הנדימן handyman'),
  ('home-repair', 'мелкий ремонт домашний мастер הנדימן'),
  ('home-renovation', 'ремонт квартиры отделка отделочник строитель строительство שיפוצניק שיפוצים קבלן renovation'),
  ('bathroom-renovation', 'ремонт ванной санузел שיפוץ אמבטיה'),
  ('painting', 'маляр покраска стен побелка צבעי צביעה painter'),
  ('plaster-drywall', 'штукатур гипсокартонщик шпаклевка גבס טיח'),
  ('tiling', 'плиточник кафель керамогранит רצף ריצוף'),
  ('flooring', 'ламинат паркетчик полы פרקט למינציה'),
  ('carpentry', 'столяр плотник мебель на заказ נגר נגרות carpenter'),
  ('furniture-assembly', 'сборщик мебели икеа הרכבת רהיטים ikea'),
  ('upholstery', 'обивка мебели обивщик ריפוד רפד'),
  ('welding', 'сварщик решетки ворота רתך ריתוך מסגר welder'),
  ('roofing', 'кровельщик крыша גגות גגן'),
  ('glazing', 'стекольщик стекло зеркала זגג'),
  ('window-repair', 'окна окно алюминий сетки חלונות אלומיניום'),
  ('blinds-shutters', 'трисы рольставни шторы תריסים וילונות'),
  ('door-installation', 'двери дверь דלתות'),
  ('kitchen-installation', 'кухня кухни מטבחים'),
  ('locksmith', 'замок замки слесарь вскрытие замков מנעולן פורץ locksmith'),
  ('air-conditioning', 'кондиционер кондиционерщик мазган сплит климат מזגנים טכנאי מזגנים'),
  ('water-heaters', 'бойлер дуд шемеш דוד שמש'),
  ('gas-services', 'газовщик газ טכנאי גז'),
  ('waterproofing', 'гидроизоляция крыши איטום'),
  ('gardening', 'садовник газон деревья גנן גינון gardener'),
  ('pest-control', 'дезинсектор тараканы клопы травля מדביר הדברה'),
  ('appliance-repair', 'ремонт бытовой техники техник טכנאי מוצרי חשמל'),
  ('washing-machine-repair', 'стиральная машина стиралка מכונת כביסה'),
  ('refrigerator-repair', 'холодильник מקרר'),
  ('dishwasher-repair', 'посудомойка посудомоечная машина מדיח'),
  ('oven-repair', 'духовка плита תנור כיריים'),
  ('tv-repair', 'телевизор טלוויזיה'),
  ('computer-repair', 'компьютерщик компьютер ноутбук компьютерный מחשב טכנאי מחשבים'),
  ('it-support', 'компьютерщик системный администратор сисадмин תמיכה טכנית'),
  ('phone-repair', 'телефон айфон смартфон экран סלולר אייפון iphone'),
  ('network-installation', 'интернет роутер вайфай ראוטר אינטרנט'),
  ('security-systems', 'видеонаблюдение камеры сигнализация домофон מצלמות אזעקה'),
  ('house-cleaning', 'уборщица клининг генеральная уборка убрать квартиру מנקה ניקיון cleaning'),
  ('cleaning', 'уборщица клининг מנקה'),
  ('office-cleaning', 'клининг уборщица מנקה'),
  ('post-renovation-cleaning', 'клининг генеральная уборка ניקיון אחרי שיפוץ'),
  ('sofa-cleaning', 'чистка дивана диван химчистка кресла ניקוי ספות'),
  ('carpet-cleaning', 'ковер химчистка ניקוי שטיחים'),
  ('window-cleaning', 'мойка окон окна ניקוי חלונות'),
  ('waste-removal', 'мусор вынос хлама פינוי'),
  ('moving', 'переезд перевозчик грузоперевозки грузчики овала הובלות מוביל moving'),
  ('small-deliveries', 'грузоперевозки перевозка грузов доставка הובלות קטנות'),
  ('loading-unloading', 'грузчик סבל סבלים'),
  ('courier-services', 'курьер доставка שליח משלוחים'),
  ('airport-transfer', 'такси водитель трансфер аэропорт бен гурион מונית נתבג taxi'),
  ('passenger-transport', 'водитель такси перевозка людей הסעות נהג'),
  ('car-repair', 'автомеханик механик гараж ремонт машины автомобиля מוסך מכונאי'),
  ('auto-electrician', 'автоэлектрика חשמלאי רכב'),
  ('car-bodywork', 'жестянщик рихтовка покраска машины פחחות פחח'),
  ('car-wash', 'мойка машины детейлинг полировка שטיפת רכב'),
  ('tire-services', 'шины колеса пунктур פנצריה צמיגים'),
  ('roadside-assistance', 'эвакуатор прикурить גרר גרירה'),
  ('driving-lessons', 'автоинструктор уроки вождения учитель вождения автошкола מורה נהיגה'),
  ('manicure', 'маникюрша ногти гель лак шеллак нейл מניקוריסטית ציפורניים לק ג׳ל nails'),
  ('pedicure', 'педикюрша ногти стопы פדיקור'),
  ('podiatry', 'подолог פודולוג'),
  ('haircuts', 'парикмахер парикмахерская стрижка стрижки прическа волосы ספר ספרית מספרה תספורת hairdresser'),
  ('barber', 'мужская стрижка борода парикмахер ספר גברים barbershop'),
  ('hair-coloring', 'колорист покраска волос мелирование балаяж צבע שיער גוונים'),
  ('hair-extensions', 'косы дреды брейдинг афрокосички תוספות שיער צמות'),
  ('hair-removal', 'шугаринг воск депиляция эпиляция הסרת שיער שעווה'),
  ('laser-hair-removal', 'лазер эпиляция לייזר'),
  ('brows-lashes', 'бровист лешмейкер наращивание ресниц ламинирование брови ресницы גבות ריסים lashes'),
  ('makeup', 'макияж мейкап гример איפור מאפרת makeup'),
  ('permanent-makeup', 'татуаж микроблейдинг איפור קבוע'),
  ('cosmetology', 'косметолог чистка лица пилинг קוסמטיקאית טיפול פנים'),
  ('beauty', 'бьюти салон красоты'),
  ('tattoo', 'тату татуировщик татуировка קעקוע אמן קעקועים tattoo'),
  ('tattoo-removal', 'сведение тату удаление тату הסרת קעקועים'),
  ('massage', 'массажист массажистка מסאז׳ עיסוי מעסה massage'),
  ('manual-therapy', 'мануальный терапевт мануальщик остеопат טיפול מנואלי'),
  ('physiotherapy', 'физиотерапевт פיזיותרפיסט'),
  ('psychology', 'психологическая помощь консультация פסיכולוג'),
  ('psychotherapy', 'психотерапевт פסיכותרפיסט'),
  ('couples-therapy', 'семейный психолог טיפול זוגי'),
  ('nutrition', 'нутрициолог питание похудение диета תזונאית דיאטנית'),
  ('dentistry', 'стоматолог зубной врач дантист зубы רופא שיניים dentist'),
  ('speech-therapy', 'логопедия קלינאית תקשורת'),
  ('veterinary', 'ветеринарный врач וטרינר'),
  ('pet-grooming', 'грумер стрижка собак кошек ספר כלבים מספרת כלבים'),
  ('dog-training', 'кинолог дрессировщик מאלף כלבים'),
  ('babysitting', 'бебиситтер присмотр за ребенком בייביסיטר מטפלת babysitter'),
  ('childcare', 'няня детский сад מטפלת'),
  ('elder-care', 'сиделка метапелет מטפלת קשישים'),
  ('legal-services', 'юрист адвокат עורך דין lawyer'),
  ('notary', 'нотариальный перевод נוטריון'),
  ('accounting', 'бухгалтерия отчетность налоги רואה חשבון'),
  ('bookkeeping', 'бухгалтер מנהלת חשבונות'),
  ('tax-consulting', 'налоги возврат налогов יועץ מס החזרי מס'),
  ('mortgage-consulting', 'ипотека машканта משכנתא'),
  ('insurance', 'страховка страхование סוכן ביטוח'),
  ('real-estate', 'риэлтор маклер агент по недвижимости квартиры מתווך תיווך נדלן realtor'),
  ('translation', 'переводчик перевод документов מתרגם תרגום'),
  ('interpreting', 'переводчик синхронист מתורגמן'),
  ('photography', 'фотограф видеограф צלם צלמת photographer'),
  ('event-photography', 'фотограф свадебный צלם אירועים'),
  ('family-photography', 'фотограф фотосессия צלמת משפחה'),
  ('commercial-photography', 'фотограф фотосессия צלם מוצרים'),
  ('video-production', 'видеограф оператор видео צלם וידאו'),
  ('video-editing', 'монтажер עורך וידאו'),
  ('event-host', 'тамада аниматор מנחה אירועים'),
  ('kids-parties', 'аниматор день рождения клоун מפעיל ימי הולדת'),
  ('dj', 'музыка на свадьбу дискотека תקליטן'),
  ('cakes-desserts', 'кондитер торт выпечка עוגות קונדיטור'),
  ('personal-chef', 'повар шеф שף'),
  ('floristry', 'флорист цветы букет פרחים שוזר'),
  ('tailoring', 'швея портной ателье подшить תופרת חייט'),
  ('shoe-repair', 'сапожник обувь סנדלר'),
  ('watch-repair', 'часовщик часы שען'),
  ('interior-design', 'дизайнер интерьера מעצבת פנים'),
  ('graphic-design', 'дизайнер графический логотип מעצב גרפי'),
  ('web-design', 'дизайнер сайт מעצב אתרים'),
  ('web-development', 'программист веб сайт сайты создание сайтов בניית אתרים מתכנת'),
  ('software-development', 'программист разработчик מתכנת'),
  ('mobile-development', 'программист мобильное приложение מפתח אפליקציות'),
  ('seo', 'сео поисковое продвижение קידום אתרים'),
  ('online-advertising', 'таргетолог маркетолог реклама гугл фейсбук פרסום משווק'),
  ('social-media', 'смм инстаграм маркетолог smm ניהול רשתות'),
  ('fitness', 'фитнес тренер מאמן כושר'),
  ('personal-training', 'фитнес тренер מאמן כושר אישי trainer'),
  ('yoga', 'учитель йоги מורה יוגה'),
  ('hebrew-lessons', 'учитель иврита репетитор иврит ульпан מורה לעברית'),
  ('english-lessons', 'учитель английского репетитор английский מורה לאנגלית'),
  ('russian-lessons', 'учитель русского репетитор русский מורה לרוסית'),
  ('math-tutoring', 'учитель математики математика מורה למתמטיקה'),
  ('school-tutoring', 'репетитор учитель уроки מורה פרטי'),
  ('music-lessons', 'учитель музыки מורה למוזיקה'),
  ('vocal-lessons', 'вокал пение учитель вокала פיתוח קול'),
  ('dance-lessons', 'хореограф танец ריקוד'),
  ('swimming-lessons', 'плавание тренер по плаванию מורה לשחייה'),
  ('tour-guide', 'экскурсовод экскурсия מדריך טיולים')
) as t(code, terms) where t.code = c.code;

update public.published_profiles p set display_name = p.display_name;

create or replace function public.search_catalog(search_text text default '', city text default null, category text default null)
returns setof public.published_profiles
language sql stable security invoker as $$
  select p.* from public.published_profiles p
  where length(search_text)<=120
    and (city is null or p.service_country
      or (left(city,5)='zone-' and (
        p.service_region_codes @> array[substring(city from 6)]
        or exists(select 1 from public.cities c where c.region_code=substring(city from 6)
          and c.code=any(p.service_city_codes))))
      or (left(city,5)<>'zone-' and (p.service_city_codes @> array[city]
        or p.service_region_codes @> array[(select c.region_code from public.cities c where c.code=city)])))
    and (city is null or exists(select 1 from public.cities c where c.code=city and c.active)
      or exists(select 1 from public.service_regions r where 'zone-'||r.code=city))
    and (category is null or p.category_code=category or p.extra_category_codes @> array[category])
    -- The first word alone lets the trigram index narrow the rows.
    and (search_text='' or (p.search_document like coalesce((public.catalog_search_patterns(search_text))[1],'%')
      and p.search_document like all (public.catalog_search_patterns(search_text))))
  order by p.published_at desc,p.slug;
$$;

-- The same order as before when there is no text. With text: name or category
-- first, then mentions; among equals, masters serving the visitor's city.
drop function public.search_catalog_ranked(text, text, text, text);
create function public.search_catalog_ranked(search_text text default '', city text default null,
  category text default null, order_by text default null, near_city text default null)
returns setof public.published_profiles
language sql stable security invoker set search_path = '' as $$
  select p.* from public.search_catalog(search_text, city, category) p
    cross join public.review_config() s
  order by
    case when s.enabled and order_by = 'rating' then case
      when p.rating_count = 0 then 1
      when p.rating_sum >= 4 * p.rating_count then 0
      else 2 end end,
    case when s.enabled and order_by = 'rating' and p.rating_count > 0
      then public.weighted_rating(p.rating_count, p.rating_sum, s.min_votes, s.mean) end desc nulls last,
    case when search_text <> '' and p.search_head like all (public.catalog_search_patterns(search_text))
      then 0 else 1 end,
    case when near_city is null or p.service_country or p.service_city_codes @> array[near_city]
      or p.service_region_codes @> array[(select c.region_code from public.cities c where c.code = near_city)]
      then 0 else 1 end,
    case when s.enabled then p.published_at + make_interval(secs => 86400 *
        public.catalog_boost_days(p, city, category, s.min_votes, s.mean, s.reputation_days)::double precision)
      else p.published_at end desc,
    p.published_at desc, p.slug;
$$;
revoke all on function public.search_catalog_ranked(text, text, text, text, text) from public;
grant execute on function public.search_catalog_ranked(text, text, text, text, text) to anon, authenticated;

-- «сантехнк» → «сантехник». Asked only after a search found nobody. A word is
-- replaced when no page and no category knows it, by the closest word from
-- names and categories of visible pages. Null when nothing was replaced.
create function public.catalog_search_correction(search_text text) returns text
language sql stable security definer set search_path = '' as $$
  with typed as (
    select w, ord, (public.catalog_search_patterns(w))[1] as pattern
    from unnest(public.catalog_search_words(search_text)) with ordinality as t(w, ord)
    where length(search_text) <= 120
  ), checked as (
    select w, ord, char_length(w) >= 5 and w ~ '^[[:alpha:]]+$'
      and not exists (select 1 from public.published_profiles p where p.search_document like pattern)
      and not exists (select 1 from public.categories c where c.active
        and public.catalog_search_text(concat_ws(' ', c.name_ru, c.name_he, c.code, c.search_terms)) like pattern)
      as unknown
    from typed
  ), known as materialized (
    select v.word, count(*) as pages
    from public.published_profiles p
      cross join lateral regexp_split_to_table(btrim(p.search_head), '\s+') v(word)
    where exists (select 1 from checked where unknown) and char_length(v.word) >= 4
    group by v.word
  ), fixed as (
    select c.ord, c.w, (select k.word from known k
      where c.unknown and extensions.similarity(k.word, c.w) >= 0.45
      order by extensions.similarity(k.word, c.w) desc, k.pages desc, k.word limit 1) as better
    from checked c
  )
  select case when count(better) > 0 then string_agg(coalesce(better, w), ' ' order by ord) end from fixed;
$$;
revoke all on function public.catalog_search_correction(text) from public;
grant execute on function public.catalog_search_correction(text) to anon, authenticated;

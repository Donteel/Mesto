import { randomUUID, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

process.loadEnvFile(".env.local");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
  throw new Error("Demo data may only be seeded into the local test database");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  options,
);
const people = [
  [
    "anna-beauty",
    "Анна Леви · демо",
    "АЛ",
    "manicure",
    "tel-aviv",
    "#6C7764",
    "Маникюр, укрепление и аккуратный дизайн ногтей. Помогу выбрать оттенок под ваш стиль и расскажу о домашнем уходе.",
    "מניקור, חיזוק ועיצוב ציפורניים בהתאמה אישית.",
  ],
  [
    "michael-electrician",
    "Михаил Коэн · демо",
    "МК",
    "electrical-services",
    "haifa",
    "#4F6A85",
    "Диагностика электрики, установка светильников и розеток, помощь с небольшими домашними задачами. Работаю аккуратно и объясняю каждый этап.",
    "עבודות חשמל לבית, תאורה ושקעים.",
  ],
  [
    "elena-hebrew",
    "Елена Шапиро · демо",
    "ЕШ",
    "hebrew-lessons",
    "jerusalem",
    "#917260",
    "Разговорный иврит для жизни в Израиле: покупки, работа и общение с соседями. Индивидуальные занятия для начинающих и продолжающих.",
    "שיעורי עברית לחיי היום־יום, למתחילים ולמתקדמים.",
  ],
  [
    "david-photography",
    "Давид Розен · демо",
    "ДР",
    "family-photography",
    "netanya",
    "#738565",
    "Семейные прогулки с камерой, детские истории и тёплые портреты. Помогаю почувствовать себя спокойно перед объективом.",
    "צילום משפחה וילדים באווירה טבעית ונעימה.",
  ],
  [
    "maria-pilates",
    "Мария Бен-Ами · демо",
    "МБ",
    "pilates",
    "rishon-lezion",
    "#A37467",
    "Индивидуальные занятия пилатесом в комфортном темпе. Внимание к технике, осанке и последовательному движению к вашим целям.",
    "שיעורי פילאטיס אישיים בקצב נעים ובהתאמה למטרות שלכם.",
  ],
  [
    "alex-plumber",
    "Алексей Мор · демо",
    "АМ",
    "plumbing",
    "bat-yam",
    "#597D82",
    "Помощь с протечками, смесителями и домашней сантехникой. Сначала разбираемся в задаче, затем согласовываем объём работ.",
    "תיקוני אינסטלציה, ברזים ונזילות בבית.",
  ],
  [
    "irina-cleaning",
    "Ирина Ор · демо",
    "ИО",
    "house-cleaning",
    "ashdod",
    "#7A8E78",
    "Регулярная и генеральная уборка квартир. Бережно отношусь к вещам и уделяю внимание деталям, чтобы дома стало по-настоящему уютно.",
    "ניקיון קבוע ויסודי לדירות, עם תשומת לב לפרטים.",
  ],
  [
    "daniel-web",
    "Даниэль Бар · демо",
    "ДБ",
    "web-development",
    "petah-tikva",
    "#686F8D",
    "Сайты для небольших проектов и специалистов. Помогаю упорядочить информацию, подготовить страницы и удобно представить ваши услуги.",
    "בניית אתרים לעסקים קטנים ולאנשי מקצוע.",
  ],
  [
    "olga-cakes",
    "Ольга Таль · демо",
    "ОТ",
    "cakes-desserts",
    "ashkelon",
    "#AD806D",
    "Торты и небольшие десерты для семейных праздников. Обсудим настроение, оформление и любимые вкусы для вашего события.",
    "עוגות וקינוחים בהזמנה לחגיגות משפחתיות.",
  ],
  [
    "roman-aircon",
    "Роман Эли · демо",
    "РЭ",
    "air-conditioning",
    "beer-sheva",
    "#658590",
    "Обслуживание и чистка кондиционеров, диагностика и установка. Помогу подготовить домашнюю систему к жаркому сезону.",
    "התקנה, ניקוי ותחזוקה של מזגנים.",
  ],
  [
    "sofia-grooming",
    "София Галь · демо",
    "СГ",
    "pet-grooming",
    "haifa",
    "#8A8260",
    "Бережный уход за шерстью собак и кошек. Спокойный подход, знакомство с питомцем и внимание к его привычкам.",
    "טיפוח ותספורות לכלבים ולחתולים בגישה רגועה.",
  ],
  [
    "anton-moving",
    "Антон Сегаль · демо",
    "АС",
    "moving",
    "tel-aviv",
    "#687968",
    "Помощь с квартирным переездом, упаковкой вещей и перевозкой мебели. Заранее обсудим маршрут и все важные детали.",
    "הובלות דירה, אריזה והובלת רהיטים.",
  ],
];

for (const [
  suffix,
  name,
  initials,
  category,
  city,
  color,
  description,
  hebrew,
] of people) {
  const slug = "demo-" + suffix;
  const existing = await service
    .from("profiles")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existing.error) throw new Error("Unable to check demo profiles");
  if (existing.data) {
    console.log("Already exists: " + slug);
    continue;
  }
  const email = slug + "@mesto.test";
  const password = randomBytes(30).toString("base64url");
  const made = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!made.data.user) throw new Error("Unable to create demo account");
  const owner = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    options,
  );
  const paths = [];
  try {
    if ((await owner.auth.signInWithPassword({ email, password })).error)
      throw new Error("Unable to sign in demo owner");
    const draft = await owner
      .from("profiles")
      .insert({
        slug,
        display_name: name,
        description:
          description +
          "\n\n" +
          hebrew +
          "\n\nДемонстрационный профиль для тестирования Mesto. Это вымышленный специалист, связаться с ним нельзя.\nעמוד הדגמה בלבד. איש המקצוע בדיוני ואינו זמין לפניות.",
        city_code: city,
        category_code: category,
        theme_color: color,
      })
      .select("id")
      .single();
    if (!draft.data) throw new Error("Unable to create demo profile");
    const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${color}"/><circle cx="415" cy="65" r="180" fill="#ffffff" opacity=".09"/><circle cx="75" cy="455" r="180" fill="#000000" opacity=".07"/><text x="256" y="300" text-anchor="middle" font-family="Arial" font-size="145" font-weight="bold" fill="#ffffff">${initials}</text></svg>`;
    const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="${color}"/><circle cx="1180" cy="240" r="310" fill="#ffffff" opacity=".1"/><path d="M210 900V460C210 230 390 120 570 120S930 230 930 460V900" fill="#ffffff" opacity=".12"/><path d="M340 900V480C340 310 440 250 570 250S800 310 800 480V900" fill="#ffffff" opacity=".1"/><circle cx="1320" cy="710" r="340" fill="#000000" opacity=".07"/></svg>`;
    const ids = {};
    for (const [kind, source, width, height] of [
      ["avatar", avatar, 512, 512],
      ["cover", cover, 1600, 900],
    ]) {
      const id = randomUUID();
      const path = id + ".webp";
      const bytes = await sharp(Buffer.from(source))
        .webp({ quality: 82 })
        .toBuffer();
      if (
        (
          await service.storage
            .from("profile-images")
            .upload(path, bytes, { contentType: "image/webp" })
        ).error
      )
        throw new Error("Unable to upload demo artwork");
      paths.push(path);
      if (
        (
          await service.from("profile_assets").insert({
            id,
            profile_id: draft.data.id,
            kind,
            object_path: path,
            byte_size: bytes.length,
            width,
            height,
          })
        ).error
      )
        throw new Error("Unable to record demo artwork");
      ids[kind] = id;
    }
    const updated = await owner
      .from("profiles")
      .update({ avatar_asset_id: ids.avatar, cover_asset_id: ids.cover })
      .eq("id", draft.data.id)
      .select("revision")
      .single();
    if (
      !updated.data ||
      (
        await owner.rpc("publish_profile", {
          expected_revision: updated.data.revision,
        })
      ).error
    )
      throw new Error("Unable to publish demo profile");
    console.log("Published: " + slug);
  } catch (error) {
    await owner.rpc("unpublish_profile");
    if (paths.length)
      await service.storage.from("profile-images").remove(paths);
    await service.auth.admin.deleteUser(made.data.user.id);
    throw error;
  }
}
console.log("12 demo profiles ready; all demo contacts are empty.");

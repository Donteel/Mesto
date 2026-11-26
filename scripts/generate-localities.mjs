// Offline, deterministic import of the official CBS snapshot. Never rewrites
// existing city codes: profiles and shared search URLs keep their identifiers.
import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const source = JSON.parse(
  await readFile(new URL("data/localities-cbs-2023.json", root), "utf8"),
);
const legacy = {
  5000: "tel-aviv",
  3000: "jerusalem",
  4000: "haifa",
  70: "ashdod",
  7100: "ashkelon",
  9000: "beer-sheva",
  7400: "netanya",
  6200: "bat-yam",
  8300: "rishon-lezion",
  7900: "petah-tikva",
};
const russian = {
  31: "Офаким",
  70: "Ашдод",
  99: "Мицпе-Рамон",
  166: "Ган-Явне",
  168: "Кфар-Йона",
  171: "Пардесия",
  195: "Кадима — Цоран",
  240: "Йокнеам-Илит",
  246: "Нетивот",
  831: "Йерухам",
  1020: "Ор-Акива",
  1031: "Сдерот",
  1061: "Ноф-ха-Галиль",
  1139: "Кармиэль",
  1161: "Рахат",
  1200: "Модиин-Маккабим-Реут",
  1224: "Кохав-Яир — Цур-Игаль",
  1304: "Шохам",
  1309: "Эльад",
  2100: "Тират-Кармель",
  2200: "Димона",
  2300: "Кирьят-Тивон",
  2400: "Ор-Йехуда",
  2530: "Беэр-Яаков",
  2550: "Гедера",
  2560: "Арад",
  2600: "Эйлат",
  2610: "Бейт-Шемеш",
  2620: "Кирьят-Оно",
  2630: "Кирьят-Гат",
  2650: "Рамат-ха-Шарон",
  2660: "Явне",
  2710: "Умм-эль-Фахм",
  2800: "Кирьят-Шмона",
  3000: "Иерусалим",
  3570: "Ариэль",
  3616: "Маале-Адумим",
  3780: "Бейтар-Илит",
  3797: "Модиин-Илит",
  4000: "Хайфа",
  5000: "Тель-Авив — Яффо",
  6000: "Бака-эль-Гарбия",
  6100: "Бней-Брак",
  6200: "Бат-Ям",
  6300: "Гиватаим",
  6400: "Герцлия",
  6500: "Хадера",
  6600: "Холон",
  6700: "Тверия",
  6800: "Кирьят-Ата",
  6900: "Кфар-Саба",
  7000: "Лод",
  7100: "Ашкелон",
  7200: "Нес-Циона",
  7300: "Назарет",
  7400: "Нетания",
  7500: "Сахнин",
  7600: "Акко",
  7700: "Афула",
  7800: "Пардес-Хана — Каркур",
  7900: "Петах-Тиква",
  8000: "Цфат",
  8200: "Кирьят-Моцкин",
  8300: "Ришон-ле-Цион",
  8400: "Реховот",
  8500: "Рамле",
  8600: "Рамат-Ган",
  8700: "Раанана",
  8800: "Шфарам",
  8900: "Тамра",
  9000: "Беэр-Шева",
  9100: "Нагария",
  9200: "Бейт-Шеан",
  9300: "Зихрон-Яаков",
  9400: "Йехуд-Моноссон",
  9500: "Кирьят-Бялик",
  9600: "Кирьят-Ям",
  9700: "Ход-ха-Шарон",
  9800: "Биньямина — Гиват-Ада",
};
// Additional reviewed names for towns the transliteration below renders poorly.
Object.assign(russian, {
  24: "Лахиш",
  26: "Рош-Пина",
  28: "Мазкерет-Батья",
  43: "Метула",
  122: "Рамат-Ишай",
  154: "Тель-Монд",
  182: "Эвен-Йехуда",
  229: "Ганей-Тиква",
  267: "Кфар-Шмарьяху",
  466: "Бейт-Даган",
  469: "Кирьят-Экрон",
  472: "Абу-Гош",
  481: "Мгар",
  494: "Далият-эль-Кармель",
  509: "Кафр-Канна",
  531: "Арраба",
  534: "Исфия",
  537: "Фурейдис",
  541: "Джиср-эз-Зарка",
  565: "Азор",
  587: "Савьон",
  627: "Джальджулия",
  634: "Кафр-Касем",
  637: "Арара",
  638: "Калансуа",
  654: "Кафр-Кара",
  681: "Гиват-Шмуэль",
  812: "Шломи",
  874: "Мигдаль-ха-Эмек",
  1015: "Мевасерет-Цион",
  1034: "Кирьят-Малахи",
  1054: "Тель-Шева",
  1059: "Кусейфе",
  1060: "Лакия",
  1063: "Маалот-Таршиха",
  1066: "Бней-Аиш",
  1247: "Хариш",
  1263: "Кфар-Врадим",
  1271: "Лехавим",
  1286: "Сегев-Шалом",
  1303: "Хура",
  2034: "Хацор-ха-Глилит",
  2500: "Нешер",
  2640: "Рош-ха-Айин",
  2720: "Тира",
  2730: "Тайбе",
  3557: "Кедумим",
  3560: "Элькана",
  3574: "Бейт-Эль",
  3611: "Кирьят-Арба",
  3617: "Офра",
  3640: "Карней-Шомрон",
  3650: "Эфрат",
  3660: "Иммануэль",
  3730: "Гиват-Зеэв",
  3750: "Альфей-Менаше",
  3760: "Оранит",
  3769: "Хар-Адар",
  4100: "Кацрин",
  4201: "Мадждаль-Шамс",
  1056: "Эйн-Карем (сельскохозяйственная школа)",
  1084: "Бен-Шемен (молодёжная деревня)",
  1167: "Кейсария",
  1195: "Ницана (образовательная община)",
  1320: "Эйн-Хауд",
  2039: "Кирьят-Йеарим (институт)",
  3815: "Тель-Цион",
  4029: "Рамат-ха-Наси-Трамп",
});
// CBS publishes a few Hebrew names with footnote marks or stray spaces.
function hebrew(name) {
  return name
    .replace(/\*+$/, "")
    .replace(/ -(?=\S)/g, "-")
    .trim();
}
// Common name parts with an established Russian spelling.
const words = {
  bet: "Бейт",
  beit: "Бейт",
  tel: "Тель",
  el: "Эль",
  al: "аль",
  en: "Эйн",
  kefar: "Кфар",
  kafar: "Кафр",
  qiryat: "Кирьят",
  sede: "Сде",
  sedot: "Сдот",
  bene: "Бней",
  ganne: "Ганей",
  shave: "Шавей",
  newe: "Неве",
  neve: "Неве",
  nahal: "Нахаль",
  shemu: "Шму",
  qibbuz: "кибуц",
  qevuza: "квуца",
  moshav: "мошав",
  moshava: "мошава",
  "me'uhad": "меухад",
  ihud: "ихуд",
  institute: "институт",
};
const parenthetical = new Set([
  "кибуц",
  "квуца",
  "мошав",
  "мошава",
  "меухад",
  "ихуд",
  "институт",
]);
const vowels = "aeiouy";
// Approximate Cyrillic transliteration for smaller localities; the authoritative
// Hebrew and English names remain searchable. Human corrections belong above.
// CBS writes both ז and צ as "z", so the Hebrew name decides between з and ц.
function transliterate(text, he) {
  const sibilants = [...he].filter((c) => "זצץ".includes(c));
  let z = 0;
  const zLetter = () => {
    const c =
      sibilants[z++] ?? (/[צץ]/.test(he) && !he.includes("ז") ? "צ" : "ז");
    return c === "ז" ? "з" : "ц";
  };
  const pairs = {
    sh: "ш",
    kh: "х",
    ch: "х",
    zh: "ж",
    ts: "ц",
    th: "т",
    ph: "ф",
    gh: "г",
    a: "а",
    b: "б",
    c: "к",
    d: "д",
    f: "ф",
    g: "г",
    h: "х",
    i: "и",
    j: "дж",
    k: "к",
    l: "л",
    m: "м",
    n: "н",
    o: "о",
    p: "п",
    q: "к",
    r: "р",
    s: "с",
    t: "т",
    u: "у",
    v: "в",
    w: "в",
    x: "кс",
  };
  const soft = { a: "я", u: "ю", e: "е", o: "о" };
  function word(w) {
    const known = words[w.toLowerCase()];
    if (known) return known;
    const lower = w
      .toLowerCase()
      .replace(/[’]/g, "'")
      .replace(/iyyo/g, "io")
      .replace(/yy(?=[aeiou])/g, "y");
    let out = "";
    let i = 0;
    let prev = "";
    while (i < lower.length) {
      const rest = lower.slice(i);
      const afterVowel = prev === "" || prev === "'" || vowels.includes(prev);
      let m;
      if (rest[0] === "'") {
        prev = "'";
        i++;
        continue;
      }
      if ((m = /^tz|^zz|^z/.exec(rest))) {
        out += zLetter();
      } else if ((m = /^y([aueo])/.exec(rest))) {
        out += afterVowel
          ? m[1] === "e"
            ? "йе"
            : m[1] === "o"
              ? "йо"
              : soft[m[1]]
          : m[1] === "o"
            ? "ио"
            : "ь" + soft[m[1]];
      } else if ((m = /^y/.exec(rest))) {
        out += afterVowel ? "й" : "и";
      } else if ((m = /^e/.exec(rest))) {
        out += afterVowel && prev !== "i" ? "э" : "е";
      } else if (
        (m = /^i/.exec(rest)) &&
        prev !== "" &&
        prev !== "'" &&
        "aeou".includes(prev) &&
        !/^i[aeiou]/.test(rest)
      ) {
        out += "й";
      } else if ((m = /^(sh|kh|ch|zh|ts|th|ph|gh)/.exec(rest))) {
        out += pairs[m[1]];
      } else {
        m = [rest[0]];
        out += pairs[rest[0]] ?? rest[0];
      }
      prev = m[0].at(-1);
      i += m[0].length;
    }
    return out;
  }
  const result = text
    .replace(/\s*\(\s*/g, " (")
    .replace(/-\s+/g, "-")
    .replace(/\bHa(?=[A-Z])/g, "ha-")
    .replace(/\bLe(?=[A-Z])/g, "le-")
    .replace(/ Bet$/, " BETLETTER")
    .replace(/[A-Za-z'’.]+/g, (w) => {
      if (w === "ha") return "ха";
      if (w === "le") return "ле";
      if (w === "BETLETTER") return "Бет";
      const dot = w.endsWith(".") ? "." : "";
      return word(w.replace(/\.$/, "")) + dot;
    })
    .replace(
      /(^|[\s\-(/])(\p{Ll})/gu,
      (all, before, letter) => before + letter.toUpperCase(),
    )
    .replace(
      /([\s-])(Ха|Ле|Аль|Эль|Ас|Аз|Ан|Аш|Ад|Ар|Ат|А)(?=[\s-]\p{Lu})/gu,
      (all, before, part) => before + part.toLowerCase(),
    )
    .replace(/^(ха|ле|аль)-/, (part) => part[0].toUpperCase() + part.slice(1))
    .replace(/\((\p{Lu}\p{Ll}+)\)/gu, (all, part) =>
      parenthetical.has(part.toLowerCase()) ? `(${part.toLowerCase()})` : all,
    );
  // Hyphenate compound names outside parentheses, as in the reviewed list.
  const [main, ...tail] = result.split(" (");
  const joined = [
    main.replace(/ +/g, "-").replace(/-\/-/g, " / "),
    ...tail,
  ].join(" (");
  if (/\(שבט\)/.test(he) && !joined.includes("(")) return joined + " (племя)";
  if (/\(יישוב\)/.test(he) && !joined.includes("("))
    return joined + " (посёлок)";
  return joined;
}
const q = (value) => "'" + String(value).replaceAll("'", "''") + "'";
const values = source.localities.map(
  (r) =>
    `(${[legacy[r.id] ?? `il-${r.id}`, russian[r.id] ?? transliterate(r.en, r.he), hebrew(r.he)].map(q).join(",")})`,
);
// 20261028000600_localities.sql created the rows and is kept as applied.
// Names are refreshed by this later migration so existing databases update too.
await writeFile(
  new URL("supabase/migrations/20261126000100_locality_names.sql", root),
  `-- Generated by scripts/generate-localities.mjs from the committed CBS 2023 snapshot.\n-- Reviewed Russian names, Cyrillic transliteration and cleaned Hebrew names.\n-- City codes never change, so profiles and shared search URLs keep working.\nupdate public.cities c set name_ru=v.name_ru,name_he=v.name_he from (values\n${values.join(",\n")}\n) v(code,name_ru,name_he) where c.code=v.code and (c.name_ru<>v.name_ru or c.name_he<>v.name_he);\n`,
);
console.log(`Generated names for ${values.length} localities`);

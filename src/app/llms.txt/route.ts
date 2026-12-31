import { siteOrigin } from "@/lib/site";
import { serviceGroups } from "@/features/services/groups";
import { clientFaq, masterFaq, mestoSummary } from "@/features/about/content";
import { popularLocalLinks } from "@/features/local-pages/data";

export const dynamic = "force-dynamic";

/**
 * /llms.txt (llmstxt.org): a short Markdown guide to the site for AI
 * assistants. Only facts the site itself shows; landing pages come from the
 * same data as the sitemap, so the list grows with real masters.
 */
export async function GET() {
  const origin = siteOrigin();
  const url = (path: string) => `${origin}${path}`;
  let landing: { href: string; label: string }[] = [];
  try {
    landing = await popularLocalLinks("ru", 60, undefined, {
      indexed: true,
    });
  } catch {
    landing = [];
  }
  const lines = [
    "# Mesto",
    "",
    `> ${mestoSummary.ru}`,
    "",
    "Mesto (mesto.co.il) is a free directory and social network for service professionals in Israel (repair, beauty, cleaning, tutoring, events and more), in Russian and Hebrew. Clients choose a city and a service, see work photos, prices, reviews and service areas, and contact the professional directly by chat on the site, phone or WhatsApp. Mesto takes no commission and is not part of the deal or the payment. A specialist can create a page, be listed and publish posts and offers for free. Reviews are written by signed-in users, one per specialist. Mesto at mesto.co.il (mesto-dev.com until December 2026) is not related to Mesto.co or to the mesto go app.",
    "",
    "## Main pages",
    "",
    `- [О Mesto / About](${url("/ru/about")}): what Mesto is, how it works, FAQ (Hebrew: ${url("/he/about")})`,
    `- [Каталог специалистов](${url("/ru")}): search by city, service or text (Hebrew: ${url("/he")})`,
    `- [Все услуги](${url("/ru/services")}): all service sections (Hebrew: ${url("/he/services")})`,
    `- [Вопросы и ответы](${url("/ru/questions")}): practical questions about services in Israel, answered by the Mesto team and specialists`,
    `- [Для специалистов](${url("/ru/masters")}): free service page for professionals, FAQ (Hebrew: ${url("/he/masters")})`,
    `- [Условия использования](${url("/ru/terms")})`,
    "",
    "## Service sections",
    "",
    ...serviceGroups.map(
      (group) =>
        `- [${group.ru} / ${group.he}](${url(`/ru/services/${group.slug}`)})`,
    ),
    ...(landing.length
      ? [
          "",
          "## Specialists by service and city",
          "",
          ...landing.map((link) => `- [${link.label}](${url(link.href)})`),
        ]
      : []),
    "",
    "## FAQ for clients",
    "",
    ...clientFaq.ru.flatMap((item) => [
      `### ${item.question}`,
      item.answer,
      "",
    ]),
    "## FAQ for specialists",
    "",
    ...masterFaq.ru.flatMap((item) => [
      `### ${item.question}`,
      item.answer,
      "",
    ]),
    "## Optional",
    "",
    `- [Sitemap](${url("/sitemap.xml")}): every public page, including each specialist page (/p/<name>)`,
    `- [Новости Mesto](${url("/ru/news")})`,
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}

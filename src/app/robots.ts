import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";
import { searchCrawlers, trainingCrawlers } from "@/features/seo/crawlers";

// A named group replaces "*" for that robot, so every group repeats the rules.
const access = {
  allow: [
    "/",
    "/api/public-images/",
    "/api/product-images/",
    "/api/work-media/",
    // Photos of published posts and news; the routes themselves refuse
    // drafts and hidden posts.
    "/api/post-media/",
    "/api/news/images/",
    // Generated profile link previews (og:image), so Google can read them.
    "/api/og/",
  ],
  disallow: ["/auth/", "/api/"],
};

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", ...access },
      // Search engines and assistants that show the site with a link to it.
      { userAgent: [...searchCrawlers], ...access },
      // Robots that collect pages for training models. Kept as a separate
      // group: to refuse training only, replace it with `disallow: "/"`.
      { userAgent: [...trainingCrawlers], ...access },
    ],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/api/public-images/",
        "/api/product-images/",
        "/api/work-media/",
        // Generated profile link previews (og:image), so Google can read them.
        "/api/og/",
      ],
      disallow: ["/auth/", "/api/"],
    },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}

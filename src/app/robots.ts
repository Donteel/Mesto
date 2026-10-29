import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/auth/",
        "/api/images",
        "/api/messages",
        ...["ru", "he"].flatMap((locale) =>
          [
            "dashboard",
            "messages",
            "admin",
            "login",
            "register",
            "forgot-password",
            "reset-password",
          ].map((path) => `/${locale}/${path}`),
        ),
      ],
    },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}

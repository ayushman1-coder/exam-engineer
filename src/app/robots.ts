import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Pages that hold one visitor's own work, and the data behind the pages.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/attempt/", "/dashboard", "/history", "/revision", "/bookmarks", "/analytics", "/reports", "/*/practice", "/*/test"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

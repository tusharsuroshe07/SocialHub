import type { MetadataRoute } from "next";

/**
 * Generates `/robots.txt`.
 * Since Social Hub gates app content behind authentication, only public auth pages
 * are allowed for crawlers; API routes and private views are disallowed.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    rules: {
      userAgent: "*",
      allow: ["/login", "/register"],
      disallow: ["/api/", "/create", "/search", "/explore", "/settings/", "/u/", "/p/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/b300-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-12-06T04:00:00Z");
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/articles`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    {
      url: `${SITE_URL}/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    { url: `${SITE_URL}/lab`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];
}

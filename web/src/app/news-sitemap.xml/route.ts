import { SITE_URL } from "@/lib/b300-data";

export async function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
  <url>
    <loc>${SITE_URL}/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid</loc>
    <news:news>
      <news:publication>
        <news:name>Anubhav Elhence — Physical AI &amp; Systems</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>2026-12-06T00:00:00Z</news:publication_date>
      <news:title>From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 &amp; Pascal Silicon</news:title>
      <news:keywords>NVIDIA Alpamayo, Blackwell B300, VLA, Robotics, Unitree G1, MuJoCo, GEAR-SONIC, BF16, GPU Architecture</news:keywords>
    </news:news>
  </url>
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

import { AUTHOR_PROFILE, SITE_URL } from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";

export async function GET() {
  const articleUrl = `${SITE_URL}/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Anubhav Elhence — Physical AI, GPU Silicon &amp; Robotics</title>
    <link>${SITE_URL}</link>
    <description>Interactive engineering monographs, Blackwell B300 benchmarks, and closed-loop humanoid robotics research by Anubhav Elhence — Software Engineer at Google (Data Center &amp; Infrastructure) and Ph.D. researcher (BITS Pilani).</description>
    <language>en-us</language>
    <lastBuildDate>Sun, 06 Dec 2026 04:00:00 GMT</lastBuildDate>
    <image>
      <url>${AUTHOR_PROFILE.photoUrl}</url>
      <title>Anubhav Elhence — Physical AI, GPU Silicon &amp; Robotics</title>
      <link>${SITE_URL}</link>
    </image>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
    <item>
      <title>From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 &amp; Pascal Silicon</title>
      <link>${articleUrl}</link>
      <guid isPermaLink="true">${articleUrl}</guid>
      <pubDate>Sun, 06 Dec 2026 00:00:00 GMT</pubDate>
      <author>${AUTHOR_PROFILE.email} (${AUTHOR_PROFILE.name})</author>
      <category>Physical AI &amp; GPU Systems</category>
      <description><![CDATA[A complete hardware-to-humanoid engineering monograph dissecting NVIDIA Alpamayo 2 Edge (2.634B VLA) live on a 275 GB NVIDIA B300 SXM6 AC (sm_103) and a 12 GB Pascal TITAN Xp—featuring interactive WebGL GPU SM models, IEEE-754 relu2 FP16 overflow proofs, 10 Hz power/VRAM telemetry, Flow-Matching ODE simulators, and 29-DOF Unitree G1 MuJoCo videos.]]></description>
      <media:content url="${MEDIA.b300.closedLoopStoryboard}" medium="image" width="1280" height="720"/>
    </item>
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}

import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { GlobalImageLightbox } from "@/components/GlobalImageLightbox";
import { AUTHOR_PROFILE, SITE_URL } from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Anubhav Elhence — Physical AI, GPU Silicon & Robotics Engineering",
    template: "%s | Anubhav Elhence",
  },
  description:
    "Interactive systems monographs, empirical Blackwell B300 & FPGA benchmarks, WebGL hardware explainers, and closed-loop humanoid robotics research by Anubhav Elhence — Software Engineer at Google (Data Center & Infrastructure) and Ph.D. researcher (BITS Pilani).",
  authors: [{ name: AUTHOR_PROFILE.name, url: AUTHOR_PROFILE.linkedin }],
  creator: AUTHOR_PROFILE.name,
  publisher: "Anubhav Elhence",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Anubhav Elhence — Physical AI & Systems",
    images: [{ url: MEDIA.b300.closedLoopStoryboard, width: 1280, height: 720 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Anubhav Elhence — Physical AI, GPU Silicon & Robotics Engineering",
    description:
      "Deep interactive WebGL hardware explainers, empirical B300 VLA benchmarks, and humanoid robotics research.",
    images: [MEDIA.b300.closedLoopStoryboard],
  },
  alternates: {
    types: {
      "application/rss+xml": `${SITE_URL}/rss.xml`,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: AUTHOR_PROFILE.name,
    url: SITE_URL,
    image: AUTHOR_PROFILE.photoUrl,
    jobTitle: AUTHOR_PROFILE.role,
    worksFor: {
      "@type": "Organization",
      name: "Google",
      department: "Data Center Infrastructure Management (PIE)",
    },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "BITS Pilani",
    },
    sameAs: [
      AUTHOR_PROFILE.linkedin,
      AUTHOR_PROFILE.github,
      AUTHOR_PROFILE.researchgate,
      AUTHOR_PROFILE.youtube,
    ],
  };

  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <link
          rel="preload"
          as="image"
          href={AUTHOR_PROFILE.avatarUrl}
          type="image/webp"
        />
      </head>
      <body className="min-h-screen antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        <Navbar />
        <main>{children}</main>
        <Footer />
        <GlobalImageLightbox />
      </body>
    </html>
  );
}

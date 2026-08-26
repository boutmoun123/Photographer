import { Inter } from "next/font/google";
import "./globals.css";
import { readContent } from "@/lib/cmsData";
import { getSiteIconUrl } from "@/lib/siteIdentity";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"]
});

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const content = await readContent();
  const icon = getSiteIconUrl(content);

  return {
    metadataBase: new URL("https://www.yazanhamarneh.com"),
    title: "Yazan Hamarneh | Artist",
    description:
      "Photography, documentary and visual storytelling portfolio by Yazan Hamarneh.",
    alternates: { canonical: "/" },
    icons: {
      icon: [{ url: icon }],
      shortcut: [{ url: icon }],
      apple: [{ url: icon }]
    },
    openGraph: {
      title: "Yazan Hamarneh | Artist",
      description: "Photography, documentary and visual storytelling portfolio by Yazan Hamarneh.",
      url: "/",
      siteName: "Yazan Hamarneh",
      type: "website"
    }
  };
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className={inter.variable}>
        {children}
      </body>
    </html>
  );
}

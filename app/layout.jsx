import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"]
});

export const metadata = {
  metadataBase: new URL("https://www.yazanhamarneh.com"),
  title: "Yazan Hamarneh | Artist",
  description:
    "Photography, documentary and visual storytelling portfolio by Yazan Hamarneh.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Yazan Hamarneh | Artist",
    description: "Photography, documentary and visual storytelling portfolio by Yazan Hamarneh.",
    url: "/",
    siteName: "Yazan Hamarneh",
    type: "website"
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className={inter.variable}>
        {children}
      </body>
    </html>
  );
}

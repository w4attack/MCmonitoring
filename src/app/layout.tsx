import type { Metadata } from "next";
import "./globals.css";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getSiteUrl } from "@/lib/seo/site-url";

const siteDescription = "Каталог и мониторинг Minecraft-серверов (Java и Bedrock)";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "MCmonitoring",
    template: "%s — MCmonitoring",
  },
  description: siteDescription,
  applicationName: "MCmonitoring",
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "MCmonitoring",
    title: "MCmonitoring",
    description: siteDescription,
  },
  twitter: {
    card: "summary",
    title: "MCmonitoring",
    description: siteDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

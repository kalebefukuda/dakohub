import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DakoHub", template: "%s · DakoHub" },
  description: "Peças, estoque e vendas das lojas em um só lugar.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f7f7fa", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="antialiased">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

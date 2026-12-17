import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inspektorat Smart Assistant | Layanan ASN & Informasi Publik",
  description:
    "Asisten cerdas berbasis Knowledge Base resmi Inspektorat untuk mendukung pekerjaan ASN dan menyediakan informasi pelayanan publik yang akurat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased flex flex-col bg-[#f4f7fb] text-slate-900">
        {children}
      </body>
    </html>
  );
}

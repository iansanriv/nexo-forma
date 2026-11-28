import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexo Forma — Useful ideas, brought to life",
  description: "3D-printed information displays, lighting, and accessories for everyday spaces.",
  icons: {
    icon: "/images/nexo-forma-logo-transparent.png",
    shortcut: "/images/nexo-forma-logo-transparent.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

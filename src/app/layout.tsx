import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RetroOS - Windows 95 Simulator",
  description: "A retro Windows 95/98 operating system simulator game",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}

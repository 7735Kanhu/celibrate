import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import AppChrome from "@/components/layout/AppChrome";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Venuza - Discover. Celebrate. Cherish.",
  description:
    "Discover beautiful venues for weddings, birthdays, anniversaries, corporate events and every special moment on Venuza.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/images/venuza-icon.png", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans min-h-screen flex flex-col bg-lightBg text-gray-900`}>
        <AppChrome header={<Header />}>
          {children}
        </AppChrome>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import AppChrome from "@/components/layout/AppChrome";
import NavigationProgress from "@/components/ui/NavigationProgress";
import VisitorTracker from "@/components/analytics/VisitorTracker";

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
        <VisitorTracker />
        <NavigationProgress />
        <AppChrome
          header={
            <Suspense
              fallback={
                <header className="sticky top-0 z-50 w-full bg-white border-b border-gray-100 shadow-sm h-16 md:h-20" />
              }
            >
              <Header />
            </Suspense>
          }
        >
          {children}
        </AppChrome>
      </body>
    </html>
  );
}

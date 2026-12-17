import "@/styles/globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "JamsrPay sandbox",
  description: "Test a hosted crypto checkout with JamsrPay.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full flex flex-col">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex flex-col grow px-4`}
      >
        {children}
      </body>
    </html>
  );
}

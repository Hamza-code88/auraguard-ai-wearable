import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { APP_NAME } from "@/lib/config";
import { MotionProvider } from "@/components/MotionProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${APP_NAME}: Child safety watch simulator`,
  description: `Test how the ${APP_NAME} watch spots panic, ignores playground running, and locks on the wrist.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#FAFAFA] font-sans text-[#0F172A] antialiased selection:bg-[#BAE6FD] selection:text-[#0F172A]">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { APP_NAME } from "@/lib/config";
import { MotionProvider } from "@/components/MotionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME} — Autonomous Behavioral Child Safety Wearable & Digital Twin`,
  description:
    "Proactive Edge-AI behavioral child safety wearable digital twin, anti-tamper hardware architecture, and parent command ecosystem.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAFAFA] text-[#111827] antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}

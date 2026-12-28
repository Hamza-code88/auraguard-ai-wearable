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

const RUNTIME_PRELOADS = [
  "/runtime/index.js",
  "/runtime/engine.js",
  "/runtime/ui.js",
  "/runtime/kernel.js",
  "/runtime/runner.js",
  "/runtime/actions.js",
  "/runtime/action-transport.js",
  "/runtime/hocon.js",
  "/runtime/llm.js",
  "/runtime/model.js",
  "/runtime/remote.js",
  "/runtime/cruse.js",
  "/runtime/cruse-render.js",
  "/runtime/byok.js",
  "/runtime/trace.js",
  "/runtime/sandbox.js",
  "/site-actions.js",
];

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
      <head>
        <link
          rel="preload"
          href="/models/auraguard-watch-full.glb"
          as="fetch"
          crossOrigin="anonymous"
        />
        {RUNTIME_PRELOADS.map((href) => (
          <link key={href} rel="modulepreload" href={href} />
        ))}
      </head>
      <body className="min-h-screen bg-[#FAFAFA] font-sans text-[#0F172A] antialiased selection:bg-[#BAE6FD] selection:text-[#0F172A]">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}

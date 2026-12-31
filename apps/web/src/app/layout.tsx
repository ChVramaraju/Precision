import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Geist } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/shared/providers";
import "@/styles/globals.css";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Precision — Requirement Intelligence Foundation",
    template: "%s | Precision",
  },
  description:
    "Frontend foundation for Precision: turning unstructured project requests into evidence-backed, reviewable project briefs.",
};

const COLOR_SCHEME_INIT_SCRIPT =
  'try{var s=localStorage.getItem("color-scheme");var m=document.querySelector(\'meta[name="color-scheme"]\');if(m&&(s==="light"||s==="dark")){m.content=s;}}catch(e){}';

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={cn(inter.variable, jetbrainsMono.variable, "font-sans", geist.variable)}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

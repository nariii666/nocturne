import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NOCTURNE — music after dark",
  description: "A personal music and lyric visualizer."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
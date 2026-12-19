import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "NEXUS / CS2 Match Analytics", description: "CS2 match analysis and prediction tracking" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}

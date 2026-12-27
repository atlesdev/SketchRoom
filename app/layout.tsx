import type { Metadata } from "next";
import "./globals.css";
import "./developer/developer.css"

export const metadata: Metadata = {
  title: "Sketchroom — UI whiteboard",
  description: "Sketch interfaces, ask ChatGPT for feedback, and try working prototypes beside your drawings.",
  icons: { icon: "/favicon.svg" }
};
export const viewport={width:"device-width", initialScale:1, viewportFit:"cover"};
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}

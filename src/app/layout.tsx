import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "iPad Inventory",
  description: "School iPad cart inventory dashboard"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}

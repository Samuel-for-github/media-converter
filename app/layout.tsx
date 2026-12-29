import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Media Converter | AVI to MP4",
  description:
    "Convert AVI videos to MP4 directly in your browser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-gray-900">
        {children}
      </body>
    </html>
  );
}
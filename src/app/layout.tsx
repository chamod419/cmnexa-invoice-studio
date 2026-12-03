import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quotation Editor | CMNexa Invoice Studio",
  description: "Create, preview, and print a branded quotation.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
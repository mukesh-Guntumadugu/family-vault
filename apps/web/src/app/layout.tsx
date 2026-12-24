import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Family Vault — Emergency & Legacy Document Assistant",
  description:
    "Encrypted family vault for insurance policies, land deeds, and critical records with instant nominee access and multimodal AI assistance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

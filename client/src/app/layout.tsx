import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Transit Ledger | Transport Billing",
  description: "Manage shops and transport transactions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

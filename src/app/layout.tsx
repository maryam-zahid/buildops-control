import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BuildOps Control",
  description:
    "An integrated construction site management and control system with explainable task readiness and delay traceability.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
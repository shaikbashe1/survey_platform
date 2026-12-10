import type { Metadata } from "next";
import AuthProvider from "@/components/AuthProvider";
import Shell from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Remote Gen AI | Verified Indian survey respondents and AI data",
  description: "ID-verified Indian respondents and regional language AI data, with UPI payouts.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <AuthProvider>
          <Shell>{children}</Shell>
        </AuthProvider>
      </body>
    </html>
  );
}

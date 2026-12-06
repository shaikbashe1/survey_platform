"use client";
import { usePathname } from "next/navigation";
import Header from "./Header";

/** The participant workspace brings its own navbar and fills the viewport. */
export default function Shell({ children }: { children: React.ReactNode }) {
  if (usePathname().startsWith("/dashboard/participant")) return <>{children}</>;
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}

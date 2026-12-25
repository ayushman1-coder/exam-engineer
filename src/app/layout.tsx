import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { GuestProvider } from "@/components/GuestProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Exam Engineer — JEE Main, JEE Advanced and NEET Practice",
  description:
    "Practise JEE Main, JEE Advanced and NEET previous year questions by year and chapter, create custom tests, simulate exams, and analyse performance.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#17382e" },
    { media: "(prefers-color-scheme: dark)", color: "#143a2e" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('pyq_theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
        <ThemeProvider>
          <GuestProvider>
            <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-8">{children}</main>}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </GuestProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

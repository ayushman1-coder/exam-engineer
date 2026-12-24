import type { Metadata } from "next";
import { Suspense } from "react";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { GuestProvider } from "@/components/GuestProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const ibm = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-source-serif",
});

export const metadata: Metadata = {
  title: "Exam Engineer — JEE Main, JEE Advanced and NEET Practice",
  description:
    "Practise JEE Main, JEE Advanced and NEET previous year questions by year and chapter, create custom tests, simulate exams, and analyse performance.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${ibm.variable} ${sourceSerif.variable} antialiased`}>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('pyq_theme');if(t==='dark')document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
        <ThemeProvider>
          <GuestProvider>
            <Suspense
              fallback={
                <div className="min-h-screen">
                  <div className="border-b border-border px-4 py-3">
                    <div className="font-[family-name:var(--font-source-serif)] text-xl font-semibold text-brand-ink">
                      Exam Engineer
                    </div>
                  </div>
                  <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
                </div>
              }
            >
              <AppShell>{children}</AppShell>
            </Suspense>
          </GuestProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

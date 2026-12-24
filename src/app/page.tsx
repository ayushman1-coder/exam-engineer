import Link from "next/link";

export default function HomePage() {
  return (
    <section className="exam-grid relative overflow-hidden rounded-2xl border border-border panel">
      <div className="relative z-10 flex min-h-[78vh] flex-col justify-end gap-8 px-6 py-12 md:justify-center md:px-12 md:py-16">
        <div className="max-w-3xl">
          <p className="mb-3 text-sm font-semibold tracking-[0.18em] text-accent uppercase">
            JEE Main, JEE Advanced and NEET PYQ Platform
          </p>
          <h1 className="font-[family-name:var(--font-source-serif)] text-5xl leading-[1.05] font-semibold tracking-tight text-fg md:text-7xl">
            Exam Engineer
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted md:text-xl">
            Year-wise papers, chapter practice, custom tests and a real exam simulator — built on
            the full previous-year question archive.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard" className="btn btn-primary">
              Open dashboard
            </Link>
            <Link href="/years" className="btn btn-secondary">
              JEE Main by year
            </Link>
            <Link href="/advanced" className="btn btn-secondary">
              JEE Advanced papers
            </Link>
            <Link href="/neet" className="btn btn-secondary">
              NEET papers
            </Link>
            <Link href="/chapters" className="btn btn-ghost">
              JEE Main by chapter
            </Link>
            <Link href="/advanced/chapters" className="btn btn-ghost">
              JEE Advanced by chapter
            </Link>
          </div>
          <p className="mt-6 max-w-lg text-xs text-muted">
            Guest mode: progress stays on this browser/device. No login in Version 1.
          </p>
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(circle at 70% 30%, color-mix(in oklab, var(--brand) 22%, transparent), transparent 45%), radial-gradient(circle at 20% 80%, color-mix(in oklab, var(--accent) 18%, transparent), transparent 40%)",
        }}
      />
    </section>
  );
}

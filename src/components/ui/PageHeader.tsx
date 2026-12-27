import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** The top of a page, written on the board that the menu starts. */
export function PageHeader({
  title,
  children,
  back,
  sketch,
}: {
  title: string;
  /** One or two sentences under the title. */
  children?: React.ReactNode;
  back?: { href: string; label: string };
  /** A <Sketch />. Pass it from a server component, so rough.js stays out of the browser. */
  sketch?: React.ReactNode;
}) {
  return (
    <header className="board bleed -mt-8 flex items-center justify-between gap-8 pt-7 pb-13 md:min-h-50 md:pt-9">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-1 -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 font-semibold text-muted hover:text-fg">
            <ArrowLeft aria-hidden size={18} /> {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {children ? <div className="mt-3 max-w-[60ch] text-[1.0625rem] text-muted">{children}</div> : null}
      </div>
      {sketch ? <div className="h-36 shrink-0 max-md:hidden [&>svg]:h-full">{sketch}</div> : null}
    </header>
  );
}

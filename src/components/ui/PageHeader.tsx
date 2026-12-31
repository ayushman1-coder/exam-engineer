import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** The top of a page, written on the board that the menu starts. */
export function PageHeader({
  title,
  children,
  back,
  sketch,
  drawing = false,
}: {
  title: string;
  /** One or two sentences under the title. */
  children?: React.ReactNode;
  back?: { href: string; label: string };
  /** A <Sketch />. Pass it from a server component, so rough.js stays out of the browser. */
  sketch?: React.ReactNode;
  /** The sketch belongs to this page alone: larger, and shown on a phone too. */
  drawing?: boolean;
}) {
  return (
    <header className={`board bleed -mt-8 flex items-center justify-between gap-x-8 gap-y-4 pt-7 pb-13 md:min-h-50 md:pt-9 ${drawing ? "max-md:flex-col max-md:items-start" : ""}`}>
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-1 -ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 font-semibold text-muted hover:text-fg">
            <ArrowLeft aria-hidden size={18} /> {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {children ? <div className="mt-3 max-w-[60ch] text-[1.0625rem] text-muted">{children}</div> : null}
      </div>
      {sketch ? <div className={`shrink-0 [&>svg]:h-full ${drawing ? "h-36 max-md:self-center md:h-46" : "h-36 max-md:hidden"}`}>{sketch}</div> : null}
    </header>
  );
}

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function PageHeader({
  title,
  children,
  back,
}: {
  title: string;
  /** One or two sentences under the title. */
  children?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header>
      {back ? (
        <Link href={back.href} className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline">
          <ArrowLeft aria-hidden size={18} /> {back.label}
        </Link>
      ) : null}
      <h1>{title}</h1>
      {children ? <div className="mt-2 max-w-[68ch]">{children}</div> : null}
    </header>
  );
}

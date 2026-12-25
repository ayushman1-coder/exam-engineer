import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl py-8">
      <h1>This page does not exist</h1>
      <p className="mt-2">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className="btn btn-primary mt-5">
        Choose a paper
      </Link>
    </div>
  );
}

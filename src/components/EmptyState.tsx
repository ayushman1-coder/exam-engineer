export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="panel rounded-xl border-dashed p-8 text-center">
      <h3 className="font-[family-name:var(--font-source-serif)] text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted">{body}</p>
    </div>
  );
}

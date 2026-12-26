import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { neetChapterInfo } from "@/lib/neet";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = neetChapterInfo((await params).id);
  return { title: info ? `${info.name} — NEET PYQs — Exam Engineer` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  if (!neetChapterInfo((await params).id)) notFound();
  return <AdvancedPlayer mode="practice" chapter exam="neet" />;
}

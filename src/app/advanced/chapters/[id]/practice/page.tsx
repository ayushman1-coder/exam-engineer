import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { advancedChapterInfo } from "@/lib/advanced";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = advancedChapterInfo((await params).id);
  return { title: info ? `${info.name} — JEE Advanced PYQs — Exam Engineer` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  if (!advancedChapterInfo((await params).id)) notFound();
  return <AdvancedPlayer mode="practice" chapter />;
}

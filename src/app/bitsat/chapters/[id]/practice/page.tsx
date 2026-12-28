import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { bitsatChapterPage } from "@/lib/bitsat";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = bitsatChapterPage((await params).id);
  return { title: info ? `${info.name}, BITSAT — Exam Engineer` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  if (!bitsatChapterPage((await params).id)) notFound();
  return <AdvancedPlayer mode="practice" chapter exam="bitsat" />;
}

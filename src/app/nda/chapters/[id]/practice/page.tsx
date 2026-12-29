import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { ndaChapterPage } from "@/lib/nda";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = ndaChapterPage((await params).id);
  return { title: info ? `${info.name}, NDA — Exam Engineer` : "Chapter not found" };
}

export default async function Page({ params }: Props) {
  if (!ndaChapterPage((await params).id)) notFound();
  return <AdvancedPlayer mode="practice" chapter exam="nda" />;
}

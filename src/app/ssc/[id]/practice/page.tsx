import { notFound, redirect } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { sscMovedTo, sscPaperInfo } from "@/lib/ssc";

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const { id } = await params;
  if (!sscPaperInfo(id)) {
    const moved = sscMovedTo(id);
    if (moved) redirect(`/ssc/${moved}/practice`);
    notFound();
  }
  return <AdvancedPlayer mode="practice" exam="ssc" />;
}

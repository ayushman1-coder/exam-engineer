import { redirect } from "next/navigation";
import { AdvancedPlayer } from "@/components/advanced/AdvancedPlayer";
import { neetPaperInfo } from "@/lib/neet";

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const { id } = await params;
  // A written paper has no timed test: send the reader to its model answers.
  if (neetPaperInfo(id)?.written) redirect(`/neet/${id}/practice`);
  return <AdvancedPlayer mode="test" exam="neet" />;
}

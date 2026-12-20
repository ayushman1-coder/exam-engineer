import { connection } from "next/server";
import { catalogQuestionCount } from "@/lib/catalog";
import { getOptionalGuestId } from "@/lib/guest";
import { parseQuestionFilters } from "@/lib/filters";
import { json } from "@/lib/http";
import { countQuestions } from "@/lib/questions";

export async function GET(req: Request) {
  await connection();
  const guestId = await getOptionalGuestId();
  const sp = new URL(req.url).searchParams;
  const filters = parseQuestionFilters(sp, guestId ?? undefined);
  try {
    const count = await countQuestions(filters);
    if (count > 0) return json({ count });
    const fallback = catalogQuestionCount(filters);
    return json({ count: fallback || count });
  } catch (err) {
    console.error("questions/count", err);
    return json({ count: catalogQuestionCount(filters) });
  }
}

import { activityRange } from "@/lib/activity";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET(req: Request) {
  const guestId = await getOptionalGuestId();
  const range = new URL(req.url).searchParams.get("range") || "30";
  if (!guestId) return json({ range, activity: [] });
  const map: Record<string, number> = {
    today: 0,
    "7": 6,
    "30": 29,
    "90": 89,
    all: 3650,
  };
  const days = map[range] ?? 29;
  const rows = await activityRange(guestId, days);
  return json({ range, activity: rows });
}

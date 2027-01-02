import type { MetadataRoute } from "next";
import { advancedPapers } from "@/lib/advanced";
import { bitsatPapers } from "@/lib/bitsat";
import { catalogPaperList, catalogYears } from "@/lib/catalog";
import { ndaPapers, ndaYears } from "@/lib/nda";
import { neetPapers } from "@/lib/neet";
import { sheetList } from "@/lib/sheets";
import { SITE_URL } from "@/lib/site";
import { sscPapers } from "@/lib/ssc";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const under = (base: string, list: Array<{ id: string }>) => list.map((p) => `${base}/${p.id}`);
  return [
    "",
    ...["/years", "/chapters", "/custom-test", "/search", "/formulas", "/ssc", "/your-data"],
    ...["advanced", "neet", "bitsat", "nda"].flatMap((e) => [`/${e}`, `/${e}/chapters`]),
    "/nda/practice-papers",
    ...catalogYears().map((y) => `/years/${y.year}`),
    ...ndaYears().map((y) => `/nda/years/${y}`),
    ...[...new Set(neetPapers().map((p) => p.year))].map((y) => `/neet/years/${y}`),
    ...sheetList().map((s) => `/formulas/${s.key}`),
    ...under("/papers", catalogPaperList({})),
    ...under("/advanced", advancedPapers()),
    ...under("/neet", neetPapers()),
    ...under("/bitsat", bitsatPapers()),
    ...under("/nda", ndaPapers()),
    ...under("/ssc", sscPapers()),
  ].map((path) => ({ url: `${SITE_URL}${path}` }));
}

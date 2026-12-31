export type ExamOfQuestion = "main" | "advanced" | "neet" | "bitsat" | "nda" | "ssc";

/** "jee-main-2024-…:q12" → "main", "2026_P2_PHY_Q14" → "advanced", "ssc-cgl-2026-…_Q3" → "ssc" */
export function examOfQuestion(id: string): ExamOfQuestion {
  if (id.includes(":")) return "main";
  if (/^\d{4}_/.test(id)) return "advanced";
  if (id.startsWith("bitsat")) return "bitsat";
  if (id.startsWith("nda")) return "nda";
  if (id.startsWith("ssc")) return "ssc";
  return "neet";
}

import { connection } from "next/server";
import { catalogYears } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { json } from "@/lib/http";

type PaperRow = {
  id: string;
  year: number;
  session_label: string | null;
  exam_date: string | null;
  shift: number | null;
  question_count: number;
};

export async function GET() {
  await connection();
  try {
    const rows = await sql<PaperRow>(
      `select id, year, session_label, exam_date::text as exam_date, shift, question_count
       from exam_papers
       order by year desc, session_label nulls last, exam_date nulls last, shift nulls last, id`,
    );

    type ShiftNode = {
      shift: number | null;
      paperId: string;
      questionCount: number;
    };
    type DateNode = { examDate: string | null; shifts: ShiftNode[] };
    type SessionNode = { label: string | null; dates: DateNode[] };
    type YearNode = {
      year: number;
      sessions: SessionNode[];
      paperCount: number;
      questionCount: number;
    };

    const years = new Map<number, YearNode>();
    for (const r of rows) {
      let y = years.get(r.year);
      if (!y) {
        y = { year: r.year, sessions: [], paperCount: 0, questionCount: 0 };
        years.set(r.year, y);
      }
      y.paperCount += 1;
      y.questionCount += r.question_count || 0;

      let session = y.sessions.find((s) => s.label === r.session_label);
      if (!session) {
        session = { label: r.session_label, dates: [] };
        y.sessions.push(session);
      }
      let dateNode = session.dates.find((d) => d.examDate === r.exam_date);
      if (!dateNode) {
        dateNode = { examDate: r.exam_date, shifts: [] };
        session.dates.push(dateNode);
      }
      dateNode.shifts.push({
        shift: r.shift,
        paperId: r.id,
        questionCount: r.question_count || 0,
      });
    }

    const tree = [...years.values()];
    if (!tree.length) return json({ years: catalogYears() });
    return json({ years: tree });
  } catch (err) {
    console.error("meta/years", err);
    try {
      return json({ years: catalogYears() });
    } catch (catalogErr) {
      console.error("meta/years catalog", catalogErr);
      return json({ error: "Server error" }, { status: 500 });
    }
  }
}

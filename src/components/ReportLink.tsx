import { Flag } from "lucide-react";
import { CONTACT_EMAIL } from "@/lib/contact";

/** Opens an email about one question, with the question already named in it. */
export function ReportLink({ questionId, where }: { questionId: string; where?: string }) {
  const subject = `Mistake in a question (${questionId})`;
  const body = `Question: ${questionId}${where ? `\nPaper: ${where}` : ""}\n\nWhat is wrong:\n`;
  return (
    <a
      className="btn btn-ghost btn-icon"
      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
      aria-label="Report a mistake in this question by email"
      title="Report a mistake by email"
    >
      <Flag aria-hidden size={20} />
    </a>
  );
}

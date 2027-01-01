import type { Metadata } from "next";
import { DataControls } from "@/components/DataControls";
import { PageHeader } from "@/components/ui/PageHeader";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Your data — Every PYQ" };

export default function YourDataPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="Your data">
        You practise here without an account. We do not ask for your name, email, phone number or school.
      </PageHeader>
      <section className="max-w-[68ch] space-y-3">
        <h2>What is saved, and where</h2>
        <p>
          <strong>In this browser:</strong> your answers, scores, time on each question, bookmarks, custom tests, practice days and colour theme.
          Other people cannot see them, unless they use this browser. They do not move to your other devices by themselves.
        </p>
        <p>
          <strong>One cookie:</strong> a random number that is set when you start or open a JEE Main set, so that the set
          stays yours. It holds nothing about you and expires after 400 days.
        </p>
        <p>
          <strong>On the server:</strong> your answers are sent there to be marked. The site is hosted by Cloudflare, which
          handles your internet address to deliver pages and stop abuse, and keeps short technical logs.
        </p>
        <p>
          <strong>Counts for each question:</strong> how many people answered it correctly, wrongly or not at all, and their
          average time. Your answers are added to these totals without your name, cookie or any other link to you, so they
          cannot be traced back to you or taken out again.
        </p>
        <p>There are no adverts, and nothing follows you to other sites.</p>
      </section>
      <DataControls />
      <section className="max-w-[68ch] space-y-3">
        <h2>Contact</h2>
        <p>
          For questions about your data, write to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
            {CONTACT_EMAIL}
          </a>
          . If you write, we see your email address and your message, and use them only to answer you.
        </p>
      </section>
    </div>
  );
}

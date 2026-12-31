/**
 * Security checks against a running copy of the site.
 * Start one first with `npm run preview`, then run `npm test`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.BASE_URL || "http://localhost:8787";
const ANSWER_FIELDS = ["correct_option", "correct_value", "solution_latex", "answer", "solution"];

async function call(path, { method = "GET", body, raw, headers = {}, cookie, site = "same-origin" } = {}) {
  const res = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: { "content-type": "application/json", "sec-fetch-site": site, ...(cookie ? { cookie } : {}), ...headers },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, headers: res.headers, data, text };
}

/** Field names that hold an answer, anywhere inside a response. */
function answersIn(value, found = []) {
  if (Array.isArray(value)) value.forEach((v) => answersIn(v, found));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (ANSWER_FIELDS.includes(k) && v != null) found.push(k);
      else answersIn(v, found);
    }
  }
  return found;
}

async function start(mode = "test", more = {}) {
  const res = await call("/api/attempts", {
    method: "POST",
    body: {
      mode,
      sourceType: "chapter",
      title: "Security test",
      filter: { chapterIds: ["physics:capacitance"] },
      count: 5,
      durationSeconds: 600,
      ...more,
    },
  });
  assert.equal(res.status, 201, res.text.slice(0, 200));
  const cookie = res.headers.get("set-cookie");
  return { ...res, setCookie: cookie, cookie: cookie.split(";")[0], id: res.data.attempt.id };
}

test("pages send the security headers", async () => {
  const { headers } = await call("/");
  const csp = headers.get("content-security-policy");
  for (const part of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "connect-src 'self'"]) {
    assert.ok(csp.includes(part), part);
  }
  assert.ok(!csp.includes("unsafe-eval"));
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal(headers.get("x-powered-by"), null);
});

test("question files cannot be opened directly", async () => {
  for (const path of [
    "/seed/bank.json.gz",
    "/__catalog/custom-index.json.gz",
    "/__catalog/advanced/2026-paper-1.json.gz",
    "/__catalog/bitsat/bitsat-practice-1.json.gz",
    "/__catalog/bitsat/bitsat-2024.json.gz",
    "/__catalog/nda/nda-practice-1-mathematics.json.gz",
    "/__catalog/nda/nda-2021-1-mathematics.json.gz",
    "/__catalog/nda/chapters/nda-mathematics-probability.json.gz",
    "/__catalog/nda/nda-2021-2-general-ability.json.gz",
    "/__catalog/ssc/ssc-cgl-2025-t1-2025-09-17-s1.json.gz",
    "/__catalog/%61dvanced/2026-paper-1.json.gz",
    "/%5f_catalog/custom-index.json.gz",
    "//__catalog/custom-index.json.gz",
  ]) {
    const res = await call(path);
    assert.notEqual(res.status, 200, path);
  }
});

test("a timed JEE Main test holds no answers and no session id before it is submitted", async () => {
  const s = await start();
  assert.deepEqual(answersIn(s.data), []);
  assert.ok(!s.text.includes("guest_id"));
  const again = await call(`/api/attempts/${s.id}`, { method: "POST", cookie: s.cookie, body: { state: s.data.state } });
  assert.equal(again.status, 200);
  assert.deepEqual(answersIn(again.data), []);
  const early = await call(`/api/attempts/${s.id}/report`, { cookie: s.cookie });
  assert.equal(early.status, 409);
  const done = await call(`/api/attempts/${s.id}/submit`, { method: "POST", cookie: s.cookie, body: { state: s.data.state } });
  assert.equal(done.status, 200);
  assert.equal(done.data.summary.unattemptedCount, 5);
  const twice = await call(`/api/attempts/${s.id}/submit`, { method: "POST", cookie: s.cookie, body: { state: done.data.state } });
  assert.equal(twice.status, 409);
});

test("JEE Advanced, NEET, BITSAT, NDA, SSC and custom papers hold no answers", async () => {
  const custom = await call("/api/custom", {
    method: "POST",
    body: { filters: { subjects: [], chapters: [], years: [], types: [] }, counts: { main: 5, advanced: 5, neet: 5, bitsat: 5, nda: 5 } },
  });
  assert.equal(custom.status, 201);
  for (const res of [
    await call("/api/advanced/papers/2026-paper-1"),
    await call("/api/advanced/chapters/physics-capacitance"),
    await call("/api/neet/papers/neet-2025"),
    await call("/api/bitsat/papers/bitsat-practice-1"),
    await call("/api/bitsat/papers/bitsat-2024"),
    await call("/api/ssc/papers/ssc-cgl-2025-t1-2025-09-17-s1"),
    await call("/api/ssc/papers/ssc-cgl-2018-t1-2019-06-06-s1"),
    await call("/api/ssc/papers/ssc-cgl-2018-t2-2019-09-11-english"),
    await call("/api/ssc/papers/ssc-chsl-2024-t1-2024-07-01-s1"),
    await call("/api/ssc/papers/ssc-cgl-2025-t2-2026-01-19-s1"),
    await call("/api/nda/papers/nda-practice-1-general-ability"),
    await call("/api/nda/papers/nda-practice-2-general-ability"),
    await call("/api/nda/papers/nda-2021-1-mathematics"),
    await call("/api/nda/papers/nda-2021-1-general-ability"),
    await call("/api/nda/papers/nda-2021-2-mathematics"),
    await call("/api/nda/papers/nda-2019-1-general-ability"),
    await call("/api/nda/papers/nda-2019-2-general-ability"),
    await call("/api/nda/papers/nda-2018-2-general-ability"),
    await call("/api/nda/papers/nda-2018-1-general-ability"),
    await call("/api/nda/papers/nda-2017-2-general-ability"),
    await call("/api/nda/papers/nda-2017-1-general-ability"),
    await call("/api/nda/papers/nda-2020-1-general-ability"),
    await call("/api/nda/papers/nda-2022-1-general-ability"),
    await call("/api/nda/papers/nda-2026-1-general-ability"),
    await call("/api/nda/papers/nda-2025-2-general-ability"),
    await call("/api/nda/papers/nda-2025-1-general-ability"),
    await call("/api/nda/papers/nda-2011-1-general-ability"),
    await call("/api/nda/papers/nda-2012-2-general-ability"),
    await call("/api/nda/papers/nda-2013-1-general-ability"),
    await call("/api/nda/papers/nda-2014-2-general-ability"),
    await call("/api/nda/papers/nda-2014-1-general-ability"),
    await call("/api/nda/papers/nda-2015-2-general-ability"),
    await call("/api/nda/papers/nda-2015-1-general-ability"),
    await call("/api/nda/papers/nda-2016-1-general-ability"),
    await call("/api/nda/papers/nda-2016-2-general-ability"),
    await call("/api/nda/papers/nda-2023-2-general-ability"),
    await call("/api/nda/papers/nda-2024-2-general-ability"),
    await call("/api/nda/papers/nda-2024-1-general-ability"),
    await call("/api/nda/papers/nda-2023-1-general-ability"),
    await call("/api/nda/papers/nda-2022-2-general-ability"),
    await call("/api/nda/papers/nda-2013-2-general-ability"),
    await call("/api/nda/papers/nda-2012-1-general-ability"),
    await call("/api/nda/papers/nda-2011-2-general-ability"),
    await call("/api/nda/papers/nda-2010-2-general-ability"),
    await call("/api/nda/papers/nda-2010-1-general-ability"),
    await call("/api/nda/papers/nda-2009-2-general-ability"),
    await call("/api/nda/papers/nda-2009-1-general-ability"),
    await call("/api/nda/papers/nda-2026-2-general-ability"),
    await call("/api/neet/chapters/neet-physics-units-and-dimensions"),
    await call("/api/bitsat/chapters/bitsat-physics-units-and-dimensions"),
    await call("/api/nda/chapters/nda-mathematics-probability"),
    await call("/api/nda/chapters/nda-english-reading-comprehension"),
    await call("/api/custom/questions", { method: "POST", body: { ids: custom.data.ids } }),
  ]) {
    assert.equal(res.status, 200, res.text.slice(0, 200));
    assert.deepEqual(answersIn(res.data), []);
  }
});

test("SSC questions opened from saved lists hold no answers", async () => {
  const pack = await call("/api/ssc/papers/ssc-cgl-2026-t1-2026-09-30-s2");
  const id = pack.data.paper.questions[0].id;
  const res = await call("/api/custom/questions", { method: "POST", body: { ids: [id] } });
  assert.equal(res.status, 200);
  assert.equal(res.data.questions[0].id, id);
  for (const key of ["answer", "solution", "note", "cancelled"]) assert.ok(!(key in res.data.questions[0]), key);
});

test("search covers every exam and holds no answers", async () => {
  const words = { main: "capacitor", advanced: "capacitor", neet: "photosynthesis", bitsat: "capacitor", nda: "triangle", ssc: "compound interest" };
  for (const [exam, q] of Object.entries(words)) {
    const res = await call(`/api/search?q=${encodeURIComponent(q)}&exam=${exam}`);
    assert.equal(res.status, 200, exam);
    assert.ok(res.data.total > 0 && res.data.questions.length > 0, exam);
    assert.ok(res.data.questions.every((x) => x.exam === exam && x.source && x.stem), exam);
    assert.deepEqual(answersIn(res.data), [], exam);
  }
  const hindi = await call(`/api/search?q=${encodeURIComponent("त्रिभुज")}`);
  assert.ok(hindi.data.exams.ssc > 0, "Hindi");
  assert.equal((await call("/api/search?q=capacitor&exam=nothing")).status, 400);
});

test("a custom test can be made from SSC questions", async () => {
  const filters = { subjects: ["reasoning"], chapters: [], years: [2025], types: [] };
  const count = await call("/api/custom/count", { method: "POST", body: filters });
  assert.ok(count.data.available.cgl > 0 && count.data.available.chsl > 0);
  const made = await call("/api/custom", { method: "POST", body: { filters, counts: { cgl: 5, chsl: 5 } } });
  assert.equal(made.status, 201);
  assert.equal(new Set(made.data.ids).size, 10);
  assert.equal(made.data.ids.filter((id) => id.startsWith("ssc-cgl-2025")).length, 5);
  assert.equal(made.data.ids.filter((id) => id.startsWith("ssc-chsl-2025")).length, 5);
  const open = await call("/api/custom/questions", { method: "POST", body: { ids: made.data.ids } });
  assert.equal(open.data.questions.length, 10);
  assert.ok(open.data.questions.every((q) => q.subject === "reasoning"));
  assert.deepEqual(answersIn(open.data), []);
});

test("the session cookie is safe", async () => {
  const { setCookie } = await start();
  for (const flag of ["HttpOnly", "Secure", "SameSite=lax", "Path=/"]) {
    assert.ok(setCookie.toLowerCase().includes(flag.toLowerCase()), flag);
  }
});

test("one visitor cannot open or change another visitor's attempt", async () => {
  const [a, b] = [await start(), await start()];
  for (const [path, method] of [
    ["", "GET"],
    ["/report", "GET"],
    ["/submit", "POST"],
  ]) {
    const res = await call(`/api/attempts/${a.id}${path}`, { method, cookie: b.cookie, body: method === "POST" ? {} : undefined });
    assert.equal(res.status, 404, `${method} ${path}`);
  }
  // Sending a copy of the attempt does not take it over.
  const stolen = await call(`/api/attempts/${a.id}/submit`, { method: "POST", cookie: b.cookie, body: { state: a.data.state } });
  assert.equal(stolen.status, 404);
  assert.equal((await call(`/api/attempts/${a.id}`)).status, 401);
  assert.equal((await call(`/api/attempts/${a.id}`, { cookie: a.cookie })).data.attempt.status, "in_progress");
});

test("other sites cannot send requests that change something", async () => {
  for (const [path, method] of [
    ["/api/attempts", "POST"],
    ["/api/custom", "POST"],
    ["/api/custom/submit", "POST"],
    ["/api/bookmarks", "POST"],
    ["/api/reports", "POST"],
    ["/api/guest", "DELETE"],
  ]) {
    const res = await call(path, { method, body: {}, site: "cross-site" });
    assert.equal(res.status, 403, path);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  }
});

test("bad input is refused without an internal error", async () => {
  const s = await start();
  const filters = { subjects: [], chapters: [], years: [], types: [] };
  const counts = { main: 5, advanced: 0, neet: 0 };
  const cases = [
    ["/api/attempts", { raw: "{not json" }],
    ["/api/attempts", { body: { mode: "admin", sourceType: "paper", title: "x" } }],
    ["/api/attempts", { body: { mode: "test", sourceType: "chapter", title: "x", filter: { chapterIds: Array(50).fill("physics:capacitance") } } }],
    ["/api/attempts", { body: { mode: "test", sourceType: "custom", title: "x", count: 100000 } }],
    ["/api/attempts", { body: { mode: "test", sourceType: "chapter", title: "x", filter: { chapterIds: ["nope"] } } }],
    ["/api/attempts", { body: { mode: "test", sourceType: "paper", title: "x", paperId: "../../bank" } }],
    ["/api/attempts", { body: { mode: "test", sourceType: "paper", title: "x", paperId: "../advanced/2026-paper-1" } }],
    ["/api/custom", { body: { filters, counts: { main: 100000, advanced: 0, neet: 0 } } }],
    ["/api/custom", { body: { filters, counts: { main: -1, advanced: 0, neet: 0 } } }],
    ["/api/custom", { body: { filters: { ...filters, chapters: ["' or 1=1 --"] }, counts } }],
    ["/api/custom", { body: { filters: { ...filters, years: [1800] }, counts } }],
    ["/api/custom/questions", { body: { ids: ["../../bank"] } }],
    ["/api/custom/questions", { raw: JSON.stringify({ ids: ["x".repeat(200_000)] }) }],
    [`/api/attempts/${s.id}/answer`, { cookie: s.cookie, body: { questionId: { $ne: 1 } } }],
  ];
  for (const [path, options] of cases) {
    const res = await call(path, { method: "POST", ...options });
    assert.ok(res.status >= 400 && res.status < 500, `${path} ${JSON.stringify(options).slice(0, 90)} gave ${res.status}`);
    assert.ok(!/node_modules|at .*\.js:\d|stack/i.test(res.text), "no stack trace");
  }
  for (const path of ["/api/neet/chapters/..%2F..%2Fcustom-index", "/api/advanced/papers/..%2F..%2Fbank", "/api/neet/papers/nope", "/api/bitsat/papers/nope", "/api/nda/papers/nope", "/api/bitsat/chapters/nope", "/api/nda/chapters/..%2F..%2Fcustom-index", "/api/media/..%2F..%2Fpackage.json", "/api/media/%E0%A4%A"]) {
    const res = await call(path);
    assert.ok(res.status >= 400 && res.status < 500, `${path} gave ${res.status}`);
  }
});

test("a browser cannot send its own marks", async () => {
  const s = await start();
  const state = structuredClone(s.data.state);
  state.attempt.marks_obtained = 300;
  state.attempt.correct_count = 75;
  state.items.forEach((i) => Object.assign(i, { is_correct: true, marks_awarded: 100 }));
  const done = await call(`/api/attempts/${s.id}/submit`, { method: "POST", cookie: s.cookie, body: { state } });
  assert.equal(done.status, 200);
  assert.equal(done.data.summary.marksObtained, 0);
  assert.equal(done.data.summary.correctCount, 0);
});

test("a broken attempt from the browser cannot replace the real one", async () => {
  const s = await start();
  const state = { attempt: { ...s.data.state.attempt, question_ids: Array(5000).fill("x") }, items: "nope" };
  const res = await call(`/api/attempts/${s.id}`, { method: "POST", cookie: s.cookie, body: { state } });
  assert.equal(res.status, 200);
  assert.equal(res.data.items.length, 5);
});

test("personal responses are never cached", async () => {
  const s = await start();
  const res = await call(`/api/attempts/${s.id}`, { cookie: s.cookie });
  assert.match(res.headers.get("cache-control"), /no-store/);
});

test("deleting the session removes the cookie", async () => {
  const s = await start();
  const res = await call("/api/guest", { method: "DELETE", cookie: s.cookie });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /pyq_guest_id=;/);
});

// Last, because it uses up this address's requests for the minute.
test("a flood of requests is slowed down", async () => {
  const codes = [];
  // The limit counts by clock minute: 3,000 requests pass 1,200 even when they fall in two of them.
  for (let i = 0; i < 60 && !codes.includes(429); i++) {
    codes.push(...(await Promise.all(Array.from({ length: 50 }, () => call("/api/health").then((r) => r.status)))));
  }
  assert.ok(codes.includes(429));
});

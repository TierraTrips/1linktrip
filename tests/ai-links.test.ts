// ai-import, website imports: no link-only filler (Dylan 12/22: "10+ categories with zero information and just the same link
// for each"). tidyEventLinks drops link-only entries to the homepage, repeats, other events/editions (sibling subdomains),
// a second Register/RSVP/Tickets, a FAQ link when the FAQs were read; folds an agenda link into the conference agenda;
// keeps at most 3, and only the action or travel topics (Dylan 12/22: "we're making a complimentary travel website", not
// re-designing theirs): no speaker list, description cut to 2 sentences, at most 5 FAQs and 3 extras. The fixture is what the import made of https://consensus.coindesk.com/ (Consensus Miami 2027).
//   AI_IMPORT_TEST=1 deno test -A tests/ai-links.test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";
const { handler, tidyEventLinks } = await import(new URL("../ai/ai-import.ts", import.meta.url).href);

const SITE = "https://consensus.coindesk.com/";
const consensus = () => ({
  title: "Consensus Miami 2027", type: "Conference", rsvp_url: SITE, rsvp_by: "",
  description: "Consensus is the most important conversation in crypto. It runs May 5-7, 2027 at the Miami Beach Convention Center. 20,000 attendees. 500 speakers. Unmissable.",
  faqs: [{ question: "Where is Consensus?", answer: "Miami Beach Convention Center." }, { question: "Is there a dress code?", answer: "Business casual." },
    { question: "What ID do I need?", answer: "A government photo ID matching your registration." }, { question: "Is there an age limit?", answer: "18+." },
    { question: "Can I bring a bag?", answer: "Small bags only." }, { question: "Who are the sponsors?", answer: "See the sponsors page." }],
  links: [
    { label: "Register", url: SITE },
    { label: "Speakers", url: SITE + "speakers/" },
    { label: "Agenda at a Glance", url: SITE + "agenda-at-a-glance/" },
    { label: "FAQ", url: SITE + "faq/" },
    { label: "Travel", url: SITE + "travel/" },
    { label: "Consensus Hong Kong 2027", url: "https://consensus-hongkong.coindesk.com/" },
    { label: "RSVP", url: "https://consensus.coindesk.com" },
    { label: "Venue and stages", url: SITE + "agenda-at-a-glance" },
    { label: "Deal Flow+ meetings", url: "https://www.consensus.coindesk.com/#dealflow" },
  ],
  extras: [{ label: "Deal Flow+", text: "", url: SITE }, { label: "Badge pickup", text: "Opens the day before at Hall A.", url: "" },
    { label: "Wi-Fi", text: "Free throughout the venue.", url: "" }, { label: "Food", text: "Food trucks outside Hall C.", url: "" }, { label: "Tracks", text: "Six stages of programming.", url: "" }],
  details: { agenda_url: "", speakers: ["Speaker One", "Speaker Two"] },
});

Deno.test("Consensus: homepage, Hong Kong, RSVP, Deal Flow+, Venue→agenda dropped; agenda folded; at most 3 links", () => {
  const d = tidyEventLinks(consensus(), SITE);
  assertEquals(d.rsvp_url, "", "RSVP to the homepage");
  assertEquals(d.details.agenda_url, SITE + "agenda-at-a-glance/", "agenda link → the conference agenda field");
  const labels = d.links.map((x: { label: string }) => x.label);
  assertEquals(labels, ["Travel"], "FAQ already read, Speakers is the site's own section, the rest is filler");
  for (const gone of ["Register", "RSVP", "Speakers", "Consensus Hong Kong 2027", "Venue and stages", "Deal Flow+ meetings", "Agenda at a Glance"]) assert(!labels.includes(gone), gone);
  assertEquals(d.extras.map((x: { label: string }) => x.label), ["Badge pickup", "Wi-Fi", "Food"], "extras with text stay (at most 3), link-only homepage extra goes");
  assertEquals(d.faqs.length, 5, "at most 5 FAQs");
  assertEquals(d.description, "Consensus is the most important conversation in crypto. It runs May 5-7, 2027 at the Miami Beach Convention Center.");
  assertEquals(d.details.speakers, [], "no speaker list");
});

Deno.test("one action, to its own page; another domain only for an action; cap of 3; idempotent", () => {
  const d = tidyEventLinks({
    type: "Race", rsvp_url: "", faqs: [], details: {},
    links: [
      { label: "Register", url: "https://www.eventbrite.com/e/123" },
      { label: "Tickets", url: "https://race.example.org/tickets" },
      { label: "Course", url: "https://race.example.org/course" },
      { label: "Partner", url: "https://sponsor.example.net/" },
      { label: "Results", url: "https://race.example.org/results" },
      { label: "Parking", url: "https://race.example.org/parking" },
      { label: "Volunteers", url: "https://race.example.org/volunteer" },
      { label: "Hotels", url: "https://race.example.org/hotels" },
      { label: "Getting there", url: "https://race.example.org/directions" },
      { label: "Half marathon 2026", url: "https://half.example.org/" },
    ],
    extras: [{ label: "Shuttle", text: "Every 15 minutes from the station.", url: "https://bus.example.com/" }],
  }, "https://www.race.example.org/");
  assertEquals(d.links.map((x: { label: string }) => x.label), ["Register", "Parking", "Hotels"]);
  assertEquals(d.extras.length, 1, "an extra with text keeps its outside link");
  assertEquals(JSON.stringify(tidyEventLinks(structuredClone(d), "https://www.race.example.org/")), JSON.stringify(d));
});

Deno.test("an RSVP on its own page stays and counts as the one action", () => {
  const d = tidyEventLinks({ type: "Party", rsvp_url: "https://ourparty.example.com/rsvp", faqs: [], details: {},
    links: [{ label: "RSVP", url: "https://ourparty.example.com/rsvp" }, { label: "Register", url: "https://ourparty.example.com/register" }, { label: "Registry", url: "https://www.zola.com/registry/x" }], extras: [] }, "https://ourparty.example.com/");
  assertEquals(d.rsvp_url, "https://ourparty.example.com/rsvp");
  assertEquals(d.links.map((x: { label: string }) => x.label), []);
});

Deno.test("url mode: the response is tidied; the prompt asks for no filler", async () => {
  const real = globalThis.fetch; let sent: any = null;
  globalThis.fetch = (async (req: Request | URL | string, init?: RequestInit) => {
    const url = typeof req === "string" ? req : req instanceof URL ? req.href : req.url;
    if (url.startsWith("https://api.anthropic.com/")) {
      sent = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_reason: "tool_use", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
        content: [{ type: "tool_use", id: "t", name: "save_event", input: consensus() }] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.startsWith("https://consensus.coindesk.com")) return new Response(`<html><body><h1>Consensus Miami 2027</h1><p>${"The biggest crypto conference. ".repeat(40)}</p></body></html>`, { status: 200, headers: { "content-type": "text/html" } });
    return new Response("no", { status: 404 });
  }) as typeof fetch;
  try {
    Deno.env.set("ANTHROPIC_API_KEY", "sk-ant-test");
    const jwt = "x." + btoa(JSON.stringify({ role: "authenticated", sub: "u1" })).replace(/=+$/, "") + ".y";
    const r = await handler(new Request("https://fn.example/ai-import", { method: "POST", headers: { authorization: "Bearer " + jwt }, body: JSON.stringify({ url: SITE }) }));
    const j = await r.json();
    assertEquals(r.status, 200);
    assertEquals(j.data.links.map((x: { label: string }) => x.label), ["Travel"]);
    assertEquals(j.data.rsvp_url, "");
    assert(/never link the site's homepage/.test(sent.system), "system prompt");
    assert(/companion for guests who travel/.test(sent.messages[0].content) && /at most 5 genuinely useful FAQs/.test(sent.messages[0].content), "website prompt: travel companion, not the site");
    assert(/Usually empty/.test(JSON.stringify(sent.tools[0].input_schema.properties.links)), "links schema");
  } finally { globalThis.fetch = real; }
});

import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import worker from "./index";

const ID = "56761188-7520-42d8-8898-ff6fc54ce618";
const REPLY_ID = "0d9f6c1e-1111-4222-8333-444455556666";
const env = {
  DOMAIN: "beyondtheheavens.org",
  RESEND_API_KEY: "test-key",
  WEBHOOK_SECRET: `whsec_${btoa("a fixed secret for tests")}`,
  FORWARD_TO: "team@gmail.example",
};

const ama = {
  from: "Ama Mensah <ama@church.example>",
  to: ["hello@beyondtheheavens.org"],
  received_for: [],
  subject: "Our projector",
  text: "It works!",
  html: "<p>It works!</p>",
  headers: {},
  authentication: { spf: "pass", dkim: "pass", dmarc: "pass" },
  message_id: "<first@church.example>",
  attachments: [],
};
const ourReply = {
  ...ama,
  from: "The Team <team@gmail.example>",
  to: [`reply+${ID}@beyondtheheavens.org`],
  subject: "Re: [hello] Our projector",
  text: "Wonderful",
  html: "<p>Wonderful</p>",
  message_id: "<second@gmail.example>",
};

let received: Record<string, object>;
let files: object[];
let sendStatus: number;
let sent: { body: Record<string, unknown>; key: string | null }[];

beforeEach(() => {
  received = { [ID]: ama };
  files = [];
  sendStatus = 200;
  sent = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (headers.get("authorization") !== "Bearer test-key")
      return new Response(null, { status: 401 });
    const { pathname, searchParams } = new URL(url);
    if (init.method === "POST" && pathname === "/emails") {
      sent.push({ body: JSON.parse(String(init.body)), key: headers.get("idempotency-key") });
      return Response.json({ id: "sent" }, { status: sendStatus });
    }
    const [, id, attachments] = /^\/emails\/receiving\/([^/]+)(\/attachments)?$/.exec(pathname)!;
    if (attachments) return Response.json({ data: files, has_more: false });
    if (searchParams.get("html_format") !== "cid") return new Response(null, { status: 422 });
    const email = received[id!];
    return email ? Response.json(email) : Response.json({}, { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());

function deliver(emailId = ID, change: { type?: string; age?: number; signature?: string } = {}) {
  const body = JSON.stringify({
    type: change.type ?? "email.received",
    data: { email_id: emailId },
  });
  const time = `${Math.floor(Date.now() / 1000) - (change.age ?? 0)}`;
  const signature = createHmac("sha256", "a fixed secret for tests")
    .update(`msg_1.${time}.${body}`)
    .digest("base64");
  return worker.fetch(
    new Request("https://mail.beyondtheheavens.org/", {
      method: "POST",
      body,
      headers: {
        "svix-id": "msg_1",
        "svix-timestamp": time,
        "svix-signature": change.signature ?? `v1,old v1,${signature}`,
      },
    }),
    env,
  );
}

test("forwards mail so that Reply comes back through us", async () => {
  expect((await deliver()).status).toBe(200);
  expect(sent).toEqual([
    {
      key: `forward/${ID}`,
      body: {
        from: '"Ama Mensah via Beyond the Heavens" <forward@beyondtheheavens.org>',
        to: "team@gmail.example",
        reply_to: `reply+${ID}@beyondtheheavens.org`,
        subject: "[hello] Our projector",
        text: "It works!",
        html: "<p>It works!</p>",
        attachments: [],
      },
    },
  ]);
});

test("our reply goes to the sender, from the address they wrote to", async () => {
  received[REPLY_ID] = ourReply;
  expect((await deliver(REPLY_ID)).status).toBe(200);
  expect(sent).toEqual([
    {
      key: `reply/${REPLY_ID}`,
      body: {
        from: '"Beyond the Heavens" <hello@beyondtheheavens.org>',
        to: "ama@church.example",
        subject: "Re: Our projector",
        text: "Wonderful",
        html: "<p>Wonderful</p>",
        attachments: [],
        headers: {
          "In-Reply-To": "<first@church.example>",
          References: "<first@church.example>",
        },
      },
    },
  ]);
});

test("a reply uses the sender's own Reply-To when there is one", async () => {
  received[ID] = { ...ama, reply_to: ["Office <office@church.example>"] };
  received[REPLY_ID] = ourReply;
  await deliver(REPLY_ID);
  expect(sent[0]!.body["to"]).toBe("office@church.example");
});

test.each([
  ["somebody else", { from: "Eve <eve@bad.example>" }],
  ["an automatic answer", { headers: { "auto-submitted": "auto-replied" } }],
])("%s cannot send as us", async (_, change) => {
  received[REPLY_ID] = { ...ourReply, ...change };
  expect((await deliver(REPLY_ID)).status).toBe(200);
  expect(sent).toEqual([]);
});

test.each([
  ["a forged copy of our address", { authentication: { dmarc: "fail" } }],
  ["mail without checks", { authentication: null }],
])("%s only makes a notice to us", async (_, change) => {
  received[REPLY_ID] = { ...ourReply, ...change };
  await deliver(REPLY_ID);
  expect(sent.map(({ body }) => body["to"])).toEqual(["team@gmail.example"]);
  expect(sent[0]!.body["subject"]).toMatch(/^Not delivered: /);
});

test("tells us when a reply is too old to deliver", async () => {
  received = { [REPLY_ID]: ourReply };
  expect((await deliver(REPLY_ID)).status).toBe(200);
  expect(sent).toHaveLength(1);
  expect(sent[0]!.body).toMatchObject({
    to: "team@gmail.example",
    subject: "Not delivered: Re: [hello] Our projector",
  });
});

test("names the hidden recipient of a blind copy", async () => {
  received[ID] = {
    ...ama,
    to: ["list@other.example"],
    received_for: ["Info@BeyondTheHeavens.org"],
  };
  await deliver();
  expect(sent[0]!.body["subject"]).toBe("[info] Our projector");
});

test("a sender's name cannot add an address or a header", async () => {
  received[ID] = { ...ama, from: '"Eve" <x@y>, \r\nBcc: "z" <eve@bad.example>' };
  await deliver();
  expect(sent[0]!.body["from"]).toMatch(
    /^"[^"<>\r\n\\]* via Beyond the Heavens" <forward@beyondtheheavens\.org>$/,
  );
});

const file = {
  filename: "a.png",
  content_type: "image/png",
  content_id: "img1",
  size: 9,
  download_url: "https://cdn.resend.app/a",
};

test("keeps attachments and pictures", async () => {
  received[ID] = { ...ama, attachments: [{}] };
  files = [file];
  await deliver();
  expect(sent[0]!.body["attachments"]).toEqual([
    {
      filename: "a.png",
      path: "https://cdn.resend.app/a",
      content_type: "image/png",
      content_id: "img1",
    },
  ]);
});

test("leaves out attachments that are too big, and says so", async () => {
  received[ID] = { ...ama, attachments: [{}] };
  files = [{ ...file, size: 20_000_000 }];
  await deliver();
  expect(sent[0]!.body["attachments"]).toEqual([]);
  expect(sent[0]!.body["text"]).toContain("a.png");
  expect(sent[0]!.body["html"]).toContain("a.png");
});

test("sends mail that has no text", async () => {
  received[ID] = { ...ama, text: null, html: null, subject: "" };
  await deliver();
  expect(sent[0]!.body).toMatchObject({ subject: "[hello] (no subject)", text: "(empty)" });
});

test("asks Resend to try again when sending fails", async () => {
  sendStatus = 429;
  expect((await deliver()).status).toBe(500);
});

test("refuses messages that Resend did not sign, and old ones", async () => {
  expect((await deliver(ID, { signature: "v1,AAAA" })).status).toBe(400);
  expect((await deliver(ID, { signature: "v1,%%%" })).status).toBe(400);
  expect((await deliver(ID, { age: 3600 })).status).toBe(400);
  expect((await worker.fetch(new Request("https://x.test/", { method: "POST" }), env)).status).toBe(
    400,
  );
  expect((await worker.fetch(new Request("https://x.test/"), env)).status).toBe(405);
  expect(sent).toEqual([]);
});

test("ignores other events", async () => {
  expect((await deliver(ID, { type: "email.sent" })).status).toBe(200);
  expect(sent).toEqual([]);
});

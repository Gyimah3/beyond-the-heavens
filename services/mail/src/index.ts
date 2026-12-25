/**
 * Mail for our domain arrives at Resend, which calls this Cloudflare Worker.
 *
 * - Mail from anybody goes on to our own mailbox. Its Reply-To holds Resend's id of the mail.
 * - Our answer comes back to that address. We look the mail up again and send the answer to the
 *   person who wrote it, from the address they wrote to. Our own mailbox stays private.
 *
 * Nothing is stored here. Resend keeps mail for 30 days, so older mail cannot be answered this way.
 */
interface Env {
  DOMAIN: string;
  RESEND_API_KEY: string;
  WEBHOOK_SECRET: string;
  /** Our own mailbox. */
  FORWARD_TO: string;
}

interface Received {
  from: string;
  to: string[];
  received_for?: string[] | null;
  reply_to?: string[] | null;
  subject: string | null;
  text: string | null;
  html: string | null;
  headers: Record<string, string> | null;
  authentication?: { dmarc?: string } | null;
  message_id: string | null;
  attachments: unknown[] | null;
}

interface ReceivedFile {
  filename: string | null;
  content_type: string;
  content_id: string | null;
  size: number;
  download_url: string;
}

const NAME = "Beyond the Heavens";
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const SIGNATURE_AGE_SECONDS = 5 * 60;
/** Gmail refuses mail over 25 MB, and attachments grow by a third on the way. */
const MAX_ATTACHMENTS_BYTES = 18_000_000;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const body = await request.text();
    if (!(await isFromResend(request.headers, body, env.WEBHOOK_SECRET))) {
      return new Response(null, { status: 400 });
    }
    const event = JSON.parse(body) as { type: string; data: { email_id: string } };
    if (event.type !== "email.received") return new Response();
    try {
      await handle(event.data.email_id, env);
      return new Response();
    } catch (error) {
      // Resend tries again for about a day. Idempotency keys stop it from sending twice.
      console.error(error);
      return new Response(null, { status: 500 });
    }
  },
};

async function handle(id: string, env: Env) {
  const mail = await getMail(id, env);
  if (!mail) throw new Error(`Resend does not have mail ${id}`);
  const recipients = [...mail.to, ...(mail.received_for ?? [])].map(address);

  const replyAddress = new RegExp(`^reply\\+(${UUID})@${env.DOMAIN.replaceAll(".", "\\.")}$`);
  const originalId = recipients.map((to) => replyAddress.exec(to)?.[1]).find(Boolean);
  if (originalId) return reply(id, mail, originalId, env);

  const mailbox = mailboxOf(recipients, env);
  await send(`forward/${id}`, env, {
    from: `"${displayName(mail.from)} via ${NAME}" <forward@${env.DOMAIN}>`,
    to: env.FORWARD_TO,
    reply_to: `reply+${id}@${env.DOMAIN}`,
    subject: `[${mailbox}] ${mail.subject || "(no subject)"}`,
    ...(await content(id, mail, env)),
  });
}

async function reply(id: string, mail: Received, originalId: string, env: Env) {
  const automatic = (header(mail, "auto-submitted") ?? "no").toLowerCase() !== "no";
  if (address(mail.from) !== address(env.FORWARD_TO) || automatic) return;

  // Anybody can write our address in "From". The DMARC check shows that it is really us.
  const genuine = mail.authentication?.dmarc === "pass";
  const original = genuine ? await getMail(originalId, env) : null;
  if (!original) {
    const reason = genuine
      ? "The mail you answered is more than 30 days old, so we no longer know who sent it."
      : "We could not check that this answer really came from you.";
    return send(`notice/${id}`, env, {
      from: `"${NAME}" <forward@${env.DOMAIN}>`,
      to: env.FORWARD_TO,
      subject: `Not delivered: ${mail.subject ?? ""}`,
      text: `${reason} Your answer was not sent. Please write to the person directly.`,
    });
  }

  const recipients = [...original.to, ...(original.received_for ?? [])].map(address);
  const messageId = original.message_id;
  await send(`reply/${id}`, env, {
    from: `"${NAME}" <${mailboxOf(recipients, env)}@${env.DOMAIN}>`,
    to: address(original.reply_to?.[0] ?? original.from),
    subject: `Re: ${(original.subject || "(no subject)").replace(/^(re:\s*)+/i, "")}`,
    ...(await content(id, mail, env)),
    ...(messageId && { headers: { "In-Reply-To": messageId, References: messageId } }),
  });
}

/** The words and attachments of a mail, ready to send on. */
async function content(id: string, mail: Received, env: Env) {
  const files = mail.attachments?.length ? await getFiles(id, env) : [];
  const tooBig = files.reduce((sum, { size }) => sum + size, 0) > MAX_ATTACHMENTS_BYTES;
  const note = tooBig
    ? `Attachments too big to send on: ${files.map(({ filename }) => filename ?? "unnamed").join(", ")}`
    : "";
  const text = [mail.text, note].filter(Boolean).join("\n\n");
  return {
    ...((text || !mail.html) && { text: text || "(empty)" }),
    ...(mail.html && { html: note ? `${mail.html}<p>${escapeHtml(note)}</p>` : mail.html }),
    attachments: tooBig
      ? []
      : files.map((file) => ({
          filename: file.filename ?? "attachment",
          path: file.download_url,
          content_type: file.content_type,
          ...(file.content_id && { content_id: file.content_id }),
        })),
  };
}

async function getMail(id: string, env: Env): Promise<Received | null> {
  const response = await resend(`/emails/receiving/${id}?html_format=cid`, env);
  if (response.status === 404) return null;
  return (await succeeded(response)).json();
}

async function getFiles(id: string, env: Env): Promise<ReceivedFile[]> {
  const response = await resend(`/emails/receiving/${id}/attachments?limit=100`, env);
  return ((await (await succeeded(response)).json()) as { data: ReceivedFile[] }).data;
}

async function send(key: string, env: Env, mail: object) {
  const headers = { "Content-Type": "application/json", "Idempotency-Key": key };
  const body = JSON.stringify(mail);
  await succeeded(await resend("/emails", env, { method: "POST", headers, body }));
}

function resend(
  path: string,
  env: Env,
  init: { headers?: object; method?: string; body?: string } = {},
) {
  return fetch(`https://api.resend.com${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${env.RESEND_API_KEY}` },
  });
}

async function succeeded(response: Response) {
  if (!response.ok) throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
  return response;
}

/** Checks the signature: https://docs.svix.com/receiving/verifying-payloads/how-manual */
async function isFromResend(headers: Headers, body: string, secret: string) {
  const id = headers.get("svix-id");
  const time = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !time || !signatures) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(time)) < SIGNATURE_AGE_SECONDS)) return false;

  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const keyBytes = fromBase64(secret.replace(/^whsec_/, ""));
  if (!keyBytes?.length) throw new Error("WEBHOOK_SECRET is not set correctly");
  const key = await crypto.subtle.importKey("raw", keyBytes, algorithm, false, ["verify"]);
  const signed = new TextEncoder().encode(`${id}.${time}.${body}`);
  for (const entry of signatures.split(" ")) {
    const signature = entry.startsWith("v1,") ? fromBase64(entry.slice(3)) : null;
    if (signature && (await crypto.subtle.verify("HMAC", key, signature, signed))) return true;
  }
  return false;
}

function fromBase64(text: string) {
  try {
    return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

/** The bare address in `Name <name@example.org>`, in lower case. */
function address(from: string) {
  return (/<([^<>]*)>\s*$/.exec(from)?.[1] ?? from).trim().toLowerCase();
}

/** A name that is safe inside quotes in a "From" line. */
function displayName(from: string) {
  const name = from.replace(/<[^<>]*>\s*$/, "").replace(/["<>\\\p{Cc}]/gu, "");
  return name.trim().slice(0, 80) || address(from).replace(/["<>\\\p{Cc}]/gu, "");
}

/** The part before the @ of the address on our domain that people wrote to. */
function mailboxOf(recipients: string[], env: Env) {
  const ours = recipients.find((to) => to.endsWith(`@${env.DOMAIN}`));
  const mailbox = ours?.slice(0, -env.DOMAIN.length - 1) ?? "";
  return /^[a-z0-9._+-]+$/.test(mailbox) ? mailbox : "hello";
}

function header(mail: Received, name: string) {
  return Object.entries(mail.headers ?? {}).find(([key]) => key.toLowerCase() === name)?.[1];
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);
}

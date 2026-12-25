# Mail forwarder

People write to any address at beyondtheheavens.org. The mail reaches our own mailbox, and when we
press Reply, our answer goes out from the address they wrote to.

```
sender → Resend → this Cloudflare Worker → Resend → our mailbox
our mailbox → Reply → Resend → this Worker → Resend → sender
```

- It stores nothing. Resend keeps mail for 30 days; after that a mail cannot be answered this way,
  and we get a "Not delivered" notice.
- Only our own mailbox can send answers, and only when the mail passes the DMARC check.
- Attachments over 18 MB in total are named but not sent on. They stay in Resend for 30 days.
- Each mail uses two from Resend's free quota of 100 a day: one in, one out.

## Setting it up

Put these in `.env` in the main folder. Git ignores that file.

```
RESEND_API_KEY=   (full access)
FORWARD_TO=       (our own mailbox)
```

Then, from the main folder:

```
pnpm dlx wrangler@4.175.0 login
./services/mail/setup.sh
```

The script puts the Worker online, adds the webhook in Resend, and gives the Worker its secrets.
Run it again after a change: it keeps the webhook that is already there.

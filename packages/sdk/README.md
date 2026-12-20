# @revdesk/sdk

Official TypeScript client for [RevDev](https://revdesk.dev), RevDesk's two-pillar developer platform on one API key:

1. **Campaigns & Comms** (`revdesk.campaigns`, `revdesk.calls`, `revdesk.sms`, `revdesk.phoneNumbers`, `revdesk.callerTrust`, `revdesk.agents`, `revdesk.webrtc`, `revdesk.mailboxes`)
2. **RevBooks API** (`revdesk.auto`) for 50-state VIN decode + NHTSA recalls, ZIP/county vehicle tax and DMV fee math, dynamic F&I/DMV checklists, deal-jacket PDF audits, and title filings.

Types are generated directly from the OpenAPI 3.1 contract.

[![npm](https://img.shields.io/npm/v/@revdesk/sdk)](https://www.npmjs.com/package/@revdesk/sdk)

- [SDK documentation](https://docs.revdesk.com/api-reference/sdks)
- [Source on GitHub](https://github.com/cell-labs-inc/revdesk-sdk)
- [OpenAPI 3.1 schema](https://www.revdesk.com/openapi.json)

## Install

```bash
npm install @revdesk/sdk
# or: bun add @revdesk/sdk
```

Requires Node 18+ (uses the global `fetch`). Works in any modern runtime; pass a custom `fetch` if
your environment doesn't provide one.

## Quickstart

```ts
import { RevDesk } from "@revdesk/sdk";

const revdesk = new RevDesk({ apiKey: process.env.REVDESK_API_KEY! });

// List phone numbers
const { data: numbers } = await revdesk.phoneNumbers.list({ limit: 25 });

// Place an outbound call
await revdesk.calls.dial({ from_number: "+15551230000", to_number: "+15554560000" });

// Send an SMS
await revdesk.sms.send({ from: "+15551230000", to: "+15554560000", message: "Hi!" });
```

## RevBooks API (VIN, 50-state taxes, F&I checklists, deal audits, titles)

```ts
// Decode a 17-char VIN + open NHTSA safety recalls
const { data: vehicle } = await revdesk.auto.decodeVin("1HGCM82633A004352");

// Calculate 50-state ZIP/county vehicle taxes and DMV fees
const { data: taxes } = await revdesk.auto.calculateTaxes({
  zip: "33131",
  selling_state: "TX",
  sale_price_cents: 4250000,
  trade_in_cents: 1200000,
  is_new: false,
});

// Generate the required desk, F&I, buyer-action, and title-vault checklist
const { data: checklist } = await revdesk.auto.checklist({
  deal_type: "finance",
  condition: "used",
  vehicle_category: "auto",
  has_trade_in: true,
  selling_state: "TX",
  zip: "33131",
});
```

## Follow up on a buying signal

When a known buyer returns to your pricing page, check which active campaign would respond.
Use an existing contact ID and a server key with `campaigns:write`. Previewing keeps the event
available and schedules no outreach.

```ts
import type { CampaignSignal } from "@revdesk/sdk";

const event = {
  signal: "pricing_revisited",
  contact_id: "contact_123",
  event_id: "web:visit-8042",
} satisfies CampaignSignal;

const { data } = await revdesk.campaigns.previewSignal(event);
console.log(data.status, data.campaign_id, data.first_step);
```

To submit the live event, call `revdesk.campaigns.recordSignal(event)` separately. RevDesk checks
routing again and can start outreach immediately. Give each event a unique `event_id` across your
workspace and reuse it for every retry.

### Choose a campaign yourself

If your app selects a specific campaign, preview enrollment with the lead's email or phone number.

```ts
import type { CampaignEnrollment } from "@revdesk/sdk";

const id = process.env.REVDESK_CAMPAIGN_ID!;
const lead = {
  email: "dana@example.com",
  signal: "pricing_revisited",
  variables: { model: "Tacoma" },
} satisfies CampaignEnrollment;

const { data } = await revdesk.campaigns.previewEnrollment(id, lead);
console.log(data.status, data.first_step, data.would_trigger_planning);
```

For live enrollment, call `revdesk.campaigns.enroll(id, lead, { idempotencyKey })`.
Reuse the same key when retrying that event. A running campaign can begin outreach immediately.
To review a new campaign first, use `revdesk.campaigns.create(draft)` to save it and
`revdesk.campaigns.start(id)` to launch it.

## Check hosted email delivery

Use a server key owned by a workspace admin or owner with the explicit `deliverability:read` scope.

```ts
const { data } = await revdesk.mailboxes.health(process.env.REVDESK_MAILBOX_ID!);
console.log(data.counts.delivered, data.placement?.providers);

if (data.placement_hold === true) console.log("Review this mailbox before sending.");
if (data.placement_hold === null) console.log("This mailbox needs a capacity review.");
```

The read returns stored observations and cannot send mail or authorize a campaign.
See [Deliverability](https://docs.revdesk.com/api-reference/deliverability) for the reporting window and a keyless sample.

## CLI

The package also installs the `revdesk` command. Use it for scripts and one-off API calls without
writing a client:

```bash
export REVDESK_API_KEY="rv_…"
npx @revdesk/sdk request GET /v1/me
npx @revdesk/sdk request GET '/v1/calls?limit=10'
npx @revdesk/sdk request POST /v1/sms/send --data '{"from":"+14155550100","to":"+14155550101","message":"Hello"}'
```

Run `npx @revdesk/sdk --help` for the complete command reference. The CLI reads credentials only
from `REVDESK_API_KEY` and sends them in the `Authorization` header.

## AI agents

Every number you buy gets a RevDesk AI agent wired up to answer it automatically. List your agents,
read which number each answers, and capture an agent's `id` to steer calls:

```ts
// Discover your agents
const { data: agents } = await revdesk.agents.list();

// Point an outbound call at a specific agent
await revdesk.calls.create({ phoneNumber: "+15554560000", assistantId: agents[0].id });

// Reassign which agent answers an inbound number
await revdesk.phoneNumbers.update(phoneId, { agent_id: agents[0].id });

// Talk to an agent straight from the browser (pair with @revdesk/webrtc)
const { data: call } = await revdesk.agents.webCall(agents[0].id);
// → { token, room_url, … } → hand to RevDeskRoom
```

`listAll()` iterates every agent across all pages.

## Configuration

```ts
new RevDesk({
  apiKey: "…", // required
  baseUrl: "https://api.revdesk.com", // optional override
  fetch: customFetch, // optional fetch implementation
  headers: { "X-App": "my-app" }, // optional headers on every request
});
```

## Pagination

List endpoints that support cursors return `{ data, meta: { cursor } }`. Use `listAll()` to iterate
every page automatically:

```ts
for await (const number of revdesk.phoneNumbers.listAll()) {
  console.log(number.phone_number);
}
```

`listAll()` is available on `campaigns`, `phoneNumbers`, `agents`, `subEntities`, and `callerTrust.reputation.numbers`.

## Idempotency

Mutating calls accept an `idempotencyKey` so a retried request is processed once. Use
`generateIdempotencyKey()` or supply your own:

```ts
import { generateIdempotencyKey } from "@revdesk/sdk";

await revdesk.sms.send(
  { from: "+15551230000", to: "+15554560000", message: "Hi!" },
  { idempotencyKey: generateIdempotencyKey() }
);
```

## Error handling

Every non-2xx response throws a `RevDeskError` with structured fields:

```ts
import { RevDeskError } from "@revdesk/sdk";

try {
  await revdesk.calls.dial({ from_number: "+1555…", to_number: "+1555…" });
} catch (err) {
  if (err instanceof RevDeskError) {
    console.error(err.code, err.status, err.message);
    if (err.fields) console.error("field errors:", err.fields);
    if (err.docUrl) console.error("see:", err.docUrl);
    if (err.isRetryable) {
      /* rate-limited or 5xx: safe to retry */
    }
  }
}
```

## Browser calling

To place calls from the browser, issue a token with this SDK and hand it to
[`@revdesk/webrtc`](https://www.npmjs.com/package/@revdesk/webrtc):

```ts
const { data } = await revdesk.webrtc.getToken({
  from_number: "+15551230000",
  to_number: "+15554560000",
});
// → pass data.token to `new RevDeskRTC({ token })` from @revdesk/webrtc
```

## License

MIT

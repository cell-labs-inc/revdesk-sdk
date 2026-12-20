import { describe, expect, it, mock } from "bun:test";

import { RevDesk } from "./client";

describe("RevDesk SDK Auto & Campaigns extensions", () => {
  it("calls Auto Layer and Campaign policy/consent endpoints with bearer auth", async () => {
    const calls: Array<{ url: string; method: string; body?: string; auth?: string }> = [];
    const fetchMock = mock(async (input: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        body: typeof init?.body === "string" ? init.body : undefined,
        auth: headers.get("Authorization") ?? undefined,
      });
      return Response.json({ data: { ok: true } });
    });

    const revdesk = new RevDesk({
      apiKey: "rv_test_123",
      baseUrl: "https://api.revdesk.com",
      fetch: fetchMock as unknown as typeof fetch,
    });

    await revdesk.auto.decodeVin("1hgcm82633a004352");
    await revdesk.auto.calculateTaxes({ zip: "77002", sale_price_cents: 4250000 });
    await revdesk.auto.checklist({ deal_type: "finance", condition: "used", zip: "33131" });
    await revdesk.campaigns.getPolicy();
    await revdesk.campaigns.checkConsent({ address: "+15555550199" });
    await revdesk.campaigns.recordConsent({
      address: "+15555550199",
      all_channels: true,
      status: "opted_out",
    });

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET https://api.revdesk.com/v1/auto/vin/1HGCM82633A004352",
      "POST https://api.revdesk.com/v1/auto/taxes",
      "POST https://api.revdesk.com/v1/auto/checklist",
      "GET https://api.revdesk.com/v1/campaigns/policy",
      "GET https://api.revdesk.com/v1/campaigns/consent?address=%2B15555550199",
      "POST https://api.revdesk.com/v1/campaigns/consent",
    ]);
    expect(calls.every((c) => c.auth === "Bearer rv_test_123")).toBe(true);
  });
});

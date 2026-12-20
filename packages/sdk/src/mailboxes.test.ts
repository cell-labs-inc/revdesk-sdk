import { describe, expect, it, mock } from "bun:test";

import { RevDesk, type SuccessOf } from "./index";

const mailboxId = "88888888-8888-4888-8888-888888888888";
const observedAt = "2026-12-16T17:30:00.000Z";
const snapshot = {
  data: {
    mailbox_id: mailboxId,
    observed_at: observedAt,
    window_start: "2026-12-09T17:30:00.000Z",
    status: "REPORTS_RECEIVED",
    truncated: false,
    counts: {
      attempted: 1,
      delivered: 1,
      failed: 0,
      cancelled: 0,
      queued: 0,
      unconfirmed: 0,
      conflicting: 0,
      unavailable_checks: 0,
    },
    placement: {
      last_checked_at: observedAt,
      providers: [{ provider: "gmail", inbox: 0, spam: 1, other: 0, pending: 0, missing: 0, unavailable: 0 }],
    },
    placement_setup: { selected: 1, readable: 1, issues: ["REVIEW_PLACEMENT"] },
    placement_hold: true,
    limits: { hourly: 3, daily: 20, minimum_spacing_seconds: 1200, valid_until: "2026-12-17T00:00:00.000Z" },
  },
} satisfies SuccessOf<"v1_mailboxes_mailboxId_health_get">;

describe("RevDev hosted mailbox health", () => {
  it("reads the selected mailbox and preserves a hold despite successful transport", async () => {
    const request = mock<typeof fetch>().mockResolvedValue(Response.json(snapshot));
    const revdesk = new RevDesk({ apiKey: "rv_test", fetch: request as unknown as typeof fetch });
    const report = await revdesk.mailboxes.health(mailboxId);
    expect(report).toEqual(snapshot);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      `https://api.revdesk.com/v1/mailboxes/${mailboxId}/health`,
      expect.objectContaining({
        method: "GET",
        body: undefined,
        headers: { Accept: "application/json", Authorization: "Bearer rv_test" },
      })
    );
  });

  it("keeps unknown observations and review status distinct from zero and false", async () => {
    const data = {
      ...snapshot.data,
      placement: null,
      placement_setup: null,
      placement_hold: null,
      limits: null,
    };
    const request = mock<typeof fetch>().mockResolvedValue(Response.json({ data }));
    const revdesk = new RevDesk({ apiKey: "rv_test", fetch: request as unknown as typeof fetch });
    expect((await revdesk.mailboxes.health(mailboxId)).data).toEqual(data);
  });

  it("escapes the path parameter and reports a denied grant without retrying", async () => {
    const request = mock<typeof fetch>().mockResolvedValue(
      Response.json({ error: { code: "forbidden", message: "Access denied" } }, { status: 403 })
    );
    const revdesk = new RevDesk({ apiKey: "rv_test", fetch: request as unknown as typeof fetch });
    await expect(revdesk.mailboxes.health("other/id?q=test")).rejects.toMatchObject({
      name: "RevDeskError",
      status: 403,
      code: "forbidden",
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe(
      "https://api.revdesk.com/v1/mailboxes/other%2Fid%3Fq%3Dtest/health"
    );
  });
});

import { describe, expect, expectTypeOf, it, mock } from "bun:test";

import {
  RevDesk,
  type CampaignDraft,
  type CampaignEnrollment,
  type CampaignSignal,
  type RequestBodyOf,
  type SuccessOf,
} from "./index";

const base = "https://api.revdesk.com/v1/campaigns";
const id = "campaign_123";
const key = "3c43a40e-14fe-40e1-bb20-81330d598132";
const event = {
  signal: "pricing_revisited",
  contact_id: "contact_123",
  event_id: "web:visit-8042",
} satisfies CampaignSignal;
const lead = {
  email: "dana@example.com",
  phone: "+15125550190",
  first_name: "Dana",
  signal: "pricing_revisited",
  variables: { model: "Tacoma", budget: "40000" },
} satisfies CampaignEnrollment;

function client() {
  const request = mock<typeof fetch>();
  const { campaigns } = new RevDesk({ apiKey: "rv_test", fetch: request as unknown as typeof fetch });
  return { request, campaigns };
}

describe("RevDev campaigns", () => {
  it("resumes pagination from the supplied cursor and keeps the state filter", async () => {
    const { request, campaigns } = client();
    request
      .mockResolvedValueOnce(Response.json({ data: [{ id: "a" }], meta: { cursor: "a", page_size: 1 } }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "b" }], meta: { page_size: 1 } }));
    const ids: string[] = [];
    for await (const item of campaigns.listAll({ state: "running", limit: 1, cursor: "start/1" })) {
      ids.push(item.id);
    }
    expect(ids).toEqual(["a", "b"]);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      `${base}?limit=1&state=running&cursor=start%2F1`,
      `${base}?limit=1&state=running&cursor=a`,
    ]);
  });

  it("loads results and keeps IDs in one path segment", async () => {
    const { request, campaigns } = client();
    request.mockResolvedValue(Response.json({ data: { results: { booked: 4 } } }));
    const { data } = await campaigns.get("sales/north?a#b");
    expect(data.results?.booked).toBe(4);
    expect(request).toHaveBeenCalledWith(
      `${base}/sales%2Fnorth%3Fa%23b`,
      expect.objectContaining({ method: "GET", body: undefined })
    );
    for (const invalid of ["", " ", ".", ".."]) {
      expect(() => campaigns.start(invalid)).toThrow(TypeError);
    }
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("accepts server defaults and returns a 201 draft without starting outreach", async () => {
    const { request, campaigns } = client();
    const draft = {
      name: "Pricing follow-up",
      audience_id: "audience_123",
      steps: [{ channel: "SMS", message: "Want a quote for the {{model}}?" }],
    } satisfies CampaignDraft;
    request.mockResolvedValue(
      Response.json({ data: { id, state: "draft", people_added: 8, people_skipped: 2 } }, { status: 201 })
    );
    const result = await campaigns.create(draft, { idempotencyKey: key });
    expectTypeOf(result.data.people_added).toEqualTypeOf<number>();
    expect(result.data).toMatchObject({ id, state: "draft", people_added: 8, people_skipped: 2 });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      base,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(draft),
        headers: expect.objectContaining({ "Idempotency-Key": key }),
      })
    );
  });

  it("previews routing for an existing contact without choosing a campaign or consuming the event", async () => {
    expectTypeOf<CampaignSignal>().toEqualTypeOf<RequestBodyOf<"v1_campaigns_signals_preview_post">>();
    expectTypeOf<Omit<typeof event, "event_id">>().not.toMatchTypeOf<CampaignSignal>();
    expectTypeOf<Omit<typeof event, "contact_id">>().not.toMatchTypeOf<CampaignSignal>();
    const { request, campaigns } = client();
    const sample = {
      data: {
        campaign_id: id,
        signal: event.signal,
        status: "would_open",
        first_step: { channel: "CALL", delay_hours: 0.5 },
        performed: false,
      },
    } satisfies SuccessOf<"v1_campaigns_signals_preview_post">;
    request.mockResolvedValue(Response.json(sample));
    const { signal } = new AbortController();
    const preview = await campaigns.previewSignal(event, { signal });
    expectTypeOf(preview.data.performed).toEqualTypeOf<false>();
    expect(preview).toEqual(sample);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(`${base}/signals/preview`, {
      method: "POST",
      body: JSON.stringify(event),
      signal,
      redirect: "error",
      headers: {
        Authorization: "Bearer rv_test",
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
  });

  it("never retries a failed signal preview against the live endpoint", async () => {
    const { request, campaigns } = client();
    request.mockResolvedValue(
      Response.json({ error: { code: "forbidden", message: "Forbidden" } }, { status: 403 })
    );
    await expect(campaigns.previewSignal(event)).rejects.toMatchObject({ name: "RevDeskError", status: 403 });
    expect(request.mock.calls.map(([url]) => url)).toEqual([`${base}/signals/preview`]);
  });

  it("records a live signal only on request and reuses the event ID on retries", async () => {
    const { request, campaigns } = client();
    const { signal } = new AbortController();
    for (const status of ["opened", "duplicate"] as const) {
      const response = {
        data: { campaign_id: id, signal: event.signal, status },
      } satisfies SuccessOf<"v1_campaigns_signals_post">;
      request.mockResolvedValueOnce(Response.json(response));
      expect(await campaigns.recordSignal(event, { signal })).toEqual(response);
    }
    expect(request).toHaveBeenCalledTimes(2);
    for (const [url, init] of request.mock.calls) {
      expect(url).toBe(`${base}/signals`);
      expect(init).toEqual({
        method: "POST",
        body: JSON.stringify(event),
        signal,
        redirect: "error",
        headers: {
          Authorization: "Bearer rv_test",
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });
    }
  });

  it("previews the signal without submitting a live enrollment", async () => {
    expectTypeOf<RequestBodyOf<"v1_campaigns_id_enroll_preview_post">>().toEqualTypeOf<
      RequestBodyOf<"v1_campaigns_id_enroll_post">
    >();
    const { request, campaigns } = client();
    const sample = {
      data: {
        campaign_id: id,
        signal: lead.signal,
        status: "would_enroll",
        would_trigger_planning: true,
        first_step: { channel: "SMS", delay_hours: 0 },
        performed: false,
      },
    } satisfies SuccessOf<"v1_campaigns_id_enroll_preview_post">;
    request.mockResolvedValue(Response.json(sample));
    const { signal } = new AbortController();
    expect(await campaigns.previewEnrollment(id, lead, { signal })).toEqual(sample);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      `${base}/${id}/enroll/preview`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(lead),
        signal,
        headers: {
          Authorization: "Bearer rv_test",
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      })
    );
  });

  it("propagates a failed preview without falling back to live enrollment", async () => {
    const { request, campaigns } = client();
    request.mockResolvedValue(
      Response.json({ error: { code: "not_found", message: "Not found" } }, { status: 404 })
    );
    await expect(campaigns.previewEnrollment(id, { phone: "+15125550190" })).rejects.toMatchObject({
      name: "RevDeskError",
      status: 404,
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe(`${base}/${id}/enroll/preview`);
  });

  it("returns a duplicate preview without requiring a signal or planning another step", async () => {
    const { request, campaigns } = client();
    const sample = {
      data: {
        campaign_id: id,
        signal: null,
        status: "already_enrolled",
        would_trigger_planning: false,
        first_step: null,
        performed: false,
      },
    } satisfies SuccessOf<"v1_campaigns_id_enroll_preview_post">;
    request.mockResolvedValue(Response.json(sample));
    expect(await campaigns.previewEnrollment(id, { email: lead.email })).toEqual(sample);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("forwards event context and preserves each enrollment outcome", async () => {
    expectTypeOf<{ variables: { model: string } }>().not.toMatchTypeOf<CampaignEnrollment>();
    expectTypeOf<{ email: string; signal: "unknown_event" }>().not.toMatchTypeOf<CampaignEnrollment>();
    for (const status of ["enrolled", "already_enrolled", "skipped"] as const) {
      const { request, campaigns } = client();
      const response = {
        data: {
          campaign_id: id,
          contact_id: "contact_123",
          contact_created: false,
          enrollment_id: status === "skipped" ? null : "enrollment_123",
          status,
          triggered: status === "enrolled",
        },
      } satisfies SuccessOf<"v1_campaigns_id_enroll_post">;
      request.mockResolvedValue(Response.json(response));
      const { signal } = new AbortController();
      expect(await campaigns.enroll(id, lead, { idempotencyKey: key, signal })).toEqual(response);
      expect(request).toHaveBeenCalledWith(
        `${base}/${id}/enroll`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify(lead),
          signal,
          headers: expect.objectContaining({ "Idempotency-Key": key, Authorization: "Bearer rv_test" }),
        })
      );
    }
  });

  it("performs only the requested campaign action and preserves its idempotency key", async () => {
    for (const action of ["start", "pause", "stop"] as const) {
      const { request, campaigns } = client();
      request.mockResolvedValue(Response.json({ data: { id, people_started: 0 } }));
      expect((await campaigns[action](id, { idempotencyKey: key })).data.people_started).toBe(0);
      expect(request).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledWith(
        `${base}/${id}/${action}`,
        expect.objectContaining({
          method: "POST",
          body: undefined,
          headers: expect.objectContaining({ "Idempotency-Key": key }),
        })
      );
    }
  });
});

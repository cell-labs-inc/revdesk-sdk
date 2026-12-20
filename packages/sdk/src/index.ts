export { RevDesk, type RevDeskOptions } from "./client";
export { RevDeskError, type ErrorEnvelope, type RevDeskErrorInit } from "./errors";
export { generateIdempotencyKey, paginate } from "./http";
export type {
  AutoChecklistRequest,
  AutoTaxRequest,
  CampaignDraft,
  CampaignEnrollment,
  CampaignSignal,
  MutationOptions,
} from "./resources";
export type {
  ItemOf,
  ListEnvelope,
  OperationId,
  QueryOf,
  RequestBodyOf,
  SuccessOf,
  operations,
} from "./types";

# @revdesk/sdk

RevDesk helps sales and service teams grow revenue and close deals faster. Our Customer Relationship
Acceleration (CRA) platform brings iMessage, WhatsApp and lead nurturing to the team you already
have. Use RevDesk alongside your existing CRM or as a standalone platform.

This repository contains the official TypeScript SDK and CLI for the RevDesk v1 API, agent skills,
and connection settings for the hosted MCP server.

[![npm](https://img.shields.io/npm/v/@revdesk/sdk)](https://www.npmjs.com/package/@revdesk/sdk)
[![agent skills](https://img.shields.io/badge/agent_skills-skills.sh-111827)](https://skills.sh/cell-labs-inc/revdesk-sdk)

[Developer platform](https://www.revdesk.com/developers) ·
[RevDesk API](https://www.revdesk.com/developers/api) ·
[Authentication](https://www.revdesk.com/developers/auth) ·
[Documentation](https://docs.revdesk.com/api-reference/sdks) ·
[npm package](https://www.npmjs.com/package/@revdesk/sdk) ·
[OpenAPI schema](https://www.revdesk.com/openapi.json) ·
[MCP server](https://www.revdesk.com/developers/mcp) ·
[CLI](https://www.revdesk.com/developers/cli) ·
[Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.cell-labs-inc%2Frevdesk-product/versions/latest)

## Install

```bash
npm install @revdesk/sdk
```

## Quickstart

```ts
import { RevDesk } from "@revdesk/sdk";

const revdesk = new RevDesk({ apiKey: process.env.REVDESK_API_KEY! });
await revdesk.calls.dial({ from_number: "+15551230000", to_number: "+15554560000" });
```

Full docs: **https://docs.revdesk.com/api-reference/sdks**

## CLI

The npm package includes the official `revdesk` command, so agents and developers can inspect the
API without writing an integration first:

```bash
npx @revdesk/sdk --help
npx @revdesk/sdk request GET '/v1/calls?limit=10'
```

## AI agents

Connect an MCP client to `https://mcp.revdesk.com/mcp` using Streamable HTTP. Sign in to RevDesk
with OAuth and choose your workspace. Clients without OAuth can use a scoped RevDesk API key as
a bearer token. Tool schemas are public. Reading workspace data and running tools require
authorization.

Try asking your assistant:

- Who asked for a quote this week and is still waiting to hear from us? Draft a follow-up for each person.
- Help me set up an AI agent on our service line to answer calls and book appointments.
- Draft a campaign for leads who went quiet after a quote. Start with a call and text anyone we miss.

This repository publishes installable agent skills, a portable
[Agent Plugin](https://agent-plugins.org/specification), MCP connection metadata, and a Codex plugin
alongside the SDK:

```bash
npx skills add cell-labs-inc/revdesk-sdk
```

The skills cover API discovery, workspace permissions, the SDK and CLI, and the remote MCP server.
See the [ChatGPT and Claude setup guide](https://docs.revdesk.com/app/chatgpt-and-claude) for the
sign-in flow and examples.

## Browser calling

To place calls from the browser, use [`@revdesk/webrtc`](https://www.npmjs.com/package/@revdesk/webrtc)
(issue the call token with this SDK, then hand it to the browser client). See the
[calling guide](https://docs.revdesk.com/api-reference/calling-paths).

## Develop

This repo is a Bun workspace mirrored from RevDesk's monorepo.

```bash
bun install
bun run build       # ESM + CJS + .d.ts (via tsdown)
bun run type-check
```

The REST types are generated from RevDesk's OpenAPI spec.

Releases are published to npm from this public repository with GitHub OIDC trusted publishing and
automatic provenance; no long-lived npm publish token is stored in GitHub.

## License

[MIT](./LICENSE) © Cell Labs, Inc. dba RevDesk

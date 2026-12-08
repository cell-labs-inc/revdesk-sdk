# RevDesk agent guidance

This public repository contains the official `@revdesk/sdk` source, RevDesk agent skills, Codex
plugin metadata, and MCP registry metadata.

- Prefer the generated SDK or the documented REST API over browser automation.
- Read `https://www.revdesk.com/developers` and `https://www.revdesk.com/openapi.json` before
  inventing an endpoint or request shape.
- For MCP, sign in with RevDesk OAuth and select the intended workspace. For the SDK, CLI, or an
  MCP client without OAuth, use an organization-scoped API key. Request only the scopes needed.
- Treat calls, messages, number purchases, hangups, and other external side effects as approval
  boundaries. Never perform them merely to test connectivity.
- Keep credentials in environment or secret stores; never write them into source, prompts, or logs.
- Use read-only scopes and approved test numbers while developing. RevDesk connects to real carrier
  networks and does not represent its API as a simulated public carrier sandbox.

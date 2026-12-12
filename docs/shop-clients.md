# Use the same shop operations from another client

Build the [shop rehearsal](shop.md) first. Choose a local client. All operations run against the built-in fictional fixture. The API is an in-process JavaScript module. No network listener or hosted provider is needed.

| Domain operation | CLI after `node dist/shop.js` | Input |
| --- | --- | --- |
| `estate.map` | `map` | `{}` |
| `migration.window` | `window` | `{}` |
| `migration.plan` | `advise winter` | `{"mode":"winter"}` or `reviewed` as the mode |
| `behavior.compare` | `compare calendar --json` | `{"rule":"calendar"}` or use `fallback`, `none`, `weekday` |
| `recovery.rehearse` | `rehearse interrupt` | `{"mode":"interrupt"}` or use `calendar`, `weekday` |

## Call the API

```sh
node --input-type=module -e "import {invoke} from './dist/shop/operations.js'; console.log(invoke('migration.plan', {mode:'winter'}))"
```

Inspect the returned decision. A successful call can return a blocked migration. A host should run synchronous Python rehearsals in a worker if it needs a responsive interface. The module throws on invalid operations.

## Local MCP transport

For a compatible stdio client, the command is `node` with the absolute path to `dist/shop-mcp.js` as its sole argument. The server uses newline-delimited JSON-RPC on stdin/stdout, supports initialize, initialized notification, ping, tools/list and tools/call, and limits incoming frames to 16,384 UTF-16 code units. Use a trusted local PATH for Node and Python. For a reproducible protocol check run `pnpm exec vitest run tests/shop-operations.test.ts` after building.

The five tools take enumerated options only. No tool accepts credentials, source text, user paths or write requests. The rehearsal creates and removes its own private temporary directory. Only the local file commands can create proposals and save a reviewed choice. This adapter is independent of Tanduna's hosted MCP.

**Client boundary.** Codex, Claude Code, Antigravity and T3 Code are integration targets. Tool parity is tested with a protocol client in this repository. No vendor-specific certification is implied. Keep sign-in inside each client. A client may send tool output to its provider, so check its data handling before connecting. For disconnected review use the selective [packet](shop.md#pass-two-counterexamples-to-another-reviewer). This project implements no token forwarding, paid provider calls or silent fallback. Remote inference would require explicit authorization, a supported SDK or provider route, a disclosed payload and a cost decision.

The transport admits up to eight outstanding local batch requests, including the one running. It answers additional batches with JSON-RPC error `-32001` while continuing to handle pings. Wait for a result before submitting another batch. Requests with invalid IDs or arguments do not occupy a worker slot.

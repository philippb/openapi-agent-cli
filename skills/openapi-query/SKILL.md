---
name: openapi-query
description: Query large OpenAPI specs with the openapi-query CLI. Use when you need endpoint lists, endpoint details, schema definitions, tags, or API info without dumping the full spec into context.
---

# openapi-query

Use the `openapi-query` CLI to inspect OpenAPI specs quickly and keep outputs compact.

## Workflow

1. Start with a search to find relevant endpoints.
2. Extract a single endpoint by path or operationId.
3. Filter output if you only need requests or responses.
4. Inspect schemas when you need payload details.

## Commands

- List endpoints:
  - `openapi-query list <spec>`
- Search endpoints:
  - `openapi-query search <spec> <term>`
- Endpoint details:
  - `openapi-query endpoint <spec> <path|operationId> [-m <method>]`
  - Filters: `--request-only`, `--response-only`, `--response <code>`
- Schema details:
  - `openapi-query schema <spec> [name]`
- Tags and info:
  - `openapi-query tags <spec>`
  - `openapi-query info <spec>`

## Notes

- The command comes before the spec path.
- The spec can be a local JSON/YAML file or a URL.
- Prefer `search` first, then `endpoint` with a filter to keep output small.

## Examples

```
openapi-query search ./openapi.json webhook
openapi-query endpoint ./openapi.json /webhooks -m POST --request-only
openapi-query schema ./openapi.json WebhookPayload
```

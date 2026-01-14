---
name: openapi-query
description: Query and summarize OpenAPI/Swagger specs with the openapi-query CLI. Use when working with OpenAPI JSON/YAML files or URLs and you need compact endpoint lists, endpoint details, schema definitions, tags, or API info without loading a full spec into context.
---

# openapi-query

Use the `openapi-query` CLI to inspect OpenAPI specs quickly and keep outputs compact.

## Workflow

1. Start with `info` or `list` to orient to the API.
2. Use `search` to narrow to relevant endpoints.
3. Extract a single endpoint by path or operationId.
4. Add a filter to keep output small when you only need request or response details.
5. Inspect schemas when you need payload details.

## Commands (compact)

- `openapi-query list <spec>`
- `openapi-query search <spec> <term>`
- `openapi-query endpoint <spec> <path|operationId> [-m <method>] [--request-only|--response-only|--response <code>]`
- `openapi-query schema <spec> [name]`
- `openapi-query tags <spec>`
- `openapi-query info <spec>`

## Spec inputs

- Use a local JSON/YAML file path or an HTTPS URL.
- Put the command before the spec path.
- Prefer `search` first, then `endpoint` with a filter to keep output small.

## References

Read `references/cli.md` for full command behavior, filters, and troubleshooting.

## Examples

```
openapi-query search ./openapi.json webhook
openapi-query endpoint ./openapi.json /webhooks -m POST --request-only
openapi-query schema ./openapi.json WebhookPayload
```

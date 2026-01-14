# openapi-query CLI reference

Use the CLI to query OpenAPI JSON/YAML files or HTTPS URLs with small, focused output.

## Input forms

- Use a local file path (JSON/YAML) or an HTTPS URL.
- Put the command before the spec path, for example: `openapi-query list ./openapi.json`.
- Pass a relative path to resolve from the current working directory.

## Commands

### list

Use `openapi-query list <spec>` to list endpoints with method, path, and a short summary.
The output ends with a `Total: <N> endpoints` line.

### search

Use `openapi-query search <spec> <term>` to match paths, summaries, descriptions,
operationIds, and tags. Expect a block per match with method + path and optional
operationId/summary lines. If nothing matches, expect:

  No endpoints found matching "<term>"

### endpoint

Use `openapi-query endpoint <spec> <path|operationId>` to extract a single operation
with resolved `$ref` content. Provide a path like `/webhooks` or an operationId like
`createWebhook`.

- Use `-m <method>` to disambiguate when a path has multiple methods.
- Use `--request-only` to keep only request details.
- Use `--response-only` to keep only response details.
- Use `--response <code>` to keep a single status code response.

If a response code is missing, expect:

  Response code "<code>" not found. Available: <codes>

### schema

Use `openapi-query schema <spec> [name]`.

- Omit `name` to list all schemas as:

  Available schemas:
  <sorted list>

- Provide `name` to return a single schema; lookup is case-insensitive.

### tags

Use `openapi-query tags <spec>` to group endpoints by tag. Untagged endpoints appear
under an `untagged` group.

### info

Use `openapi-query info <spec>` to show API metadata (title, version, description),
OpenAPI version, servers, and a stats line with endpoint and schema counts.

## Troubleshooting

- If the command and spec are swapped, expect a hint like:

  Did you mean: openapi-query <command> <spec>

- If the command is unknown, expect suggestions for common aliases (for example, `ls`
  maps to `list`, and `find` maps to `search`).

## Examples

  openapi-query list ./openapi.json
  openapi-query search ./openapi.json webhook
  openapi-query endpoint ./openapi.json /webhooks -m POST
  openapi-query endpoint ./openapi.json createWebhook
  openapi-query endpoint ./openapi.json /webhooks -m POST --request-only
  openapi-query endpoint ./openapi.json /webhooks -m POST --response-only
  openapi-query endpoint ./openapi.json /webhooks -m POST --response 200
  openapi-query schema ./openapi.json WebhookPayload

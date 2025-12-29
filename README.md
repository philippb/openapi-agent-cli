# openapi-query

Context-efficient OpenAPI spec querying for LLMs and humans. Extract just the endpoints or schemas you need without dumping a whole spec into a prompt.

## Features

- Search endpoints by keyword across paths, summaries, descriptions, operationIds, and tags.
- Extract a single endpoint with resolved $refs.
- Filter for request-only or response-only output.
- Inspect schemas with ref resolution.
- Works with JSON and YAML specs from file paths or URLs.

## Install

```bash
npm install -g openapi-query
```

Or run directly:

```bash
npx openapi-query list ./openapi.json
```

## Quick start

```bash
# list all endpoints
openapi-query list ./openapi.json

# search for endpoints related to webhooks
openapi-query search ./openapi.json webhook

# extract a single endpoint
openapi-query endpoint ./openapi.json /webhooks -m POST

# request-only output
openapi-query endpoint ./openapi.json /webhooks -m POST --request-only

# response-only output
openapi-query endpoint ./openapi.json /webhooks -m POST --response-only

# single response code
openapi-query endpoint ./openapi.json /webhooks -m POST --response 200

# inspect schemas
openapi-query schema ./openapi.json WebhookPayload
```

## Claude Code Skill

This repo includes a Claude Code skill at `skills/openapi-query`.

Personal install (available across projects):

```bash
mkdir -p ~/.claude/skills
cp -R skills/openapi-query ~/.claude/skills/openapi-query
```

Project install (shared within a repo):

```bash
mkdir -p .claude/skills
cp -R skills/openapi-query .claude/skills/openapi-query
```

Marketplace install (Claude Code plugin marketplace):

```
/plugin marketplace add <owner>/<repo>
/plugin install openapi-query@openapi-query-skills
```

## Command reference

```
openapi-query <command> <spec> [args...]

list <spec>
search <spec> <term>
endpoint <spec> <path|operationId> [-m <method>] [--request-only|--response-only|--response <code>]
schema <spec> [name]
tags <spec>
info <spec>
```

Notes:
- The command comes before the spec file.
- `<spec>` can be a local JSON/YAML file or an HTTPS URL.
- Node 18+ is required for the built-in `fetch` API.

## Example spec

See `docs/example-openapi.json` for a small OpenAPI 3 spec you can use for local testing.

## How it works

The `endpoint` and `schema` commands resolve `$ref` values to produce a self-contained view of the data you actually need. This keeps outputs compact and context-friendly.

## License

MIT

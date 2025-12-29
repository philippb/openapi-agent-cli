# AGENTS

## Default instructions

- After making changes, always run `npm test`.

## Project overview

- CLI for querying OpenAPI specs; entrypoint is `bin/openapi-query`.
- Source lives in `src/openapi-query.js`.

## Setup

```bash
npm install
```

## Common commands

```bash
# run the CLI against the example spec
node bin/openapi-query info ./docs/example-openapi.json

# lint and smoke test
npm test
```

## Simulator behavior

- This repository does not include an `app/` directory or simulator workflows.
- If an `app/` directory is added later, define the simulator detection and launch commands here.

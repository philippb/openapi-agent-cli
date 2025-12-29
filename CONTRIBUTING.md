# Contributing

Thanks for helping improve openapi-query.

## Development setup

```bash
git clone <your-fork>
cd openapi-query
npm install
```

## Running locally

```bash
node bin/openapi-query list ./docs/example-openapi.json
```

## Quality checks

```bash
npm run lint
npm run test:smoke
```

## Pull request checklist

- Describe the problem and the rationale for the change.
- Update documentation when behavior or output changes.
- Keep output stable and compact unless there is a clear improvement.

## Reporting issues

Please include:
- The command you ran.
- A minimal spec or spec snippet that reproduces the issue.
- The exact output and expected output.

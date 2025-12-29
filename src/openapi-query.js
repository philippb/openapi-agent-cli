#!/usr/bin/env node

/**
 * openapi-query - Context-efficient OpenAPI spec querying for LLMs
 *
 * Usage:
 *   openapi-query list <spec>                       List all endpoints (compact)
 *   openapi-query endpoint <spec> <path|operationId> Get full details for one endpoint (refs resolved)
 *                                                   Accepts path (/v2/tasks) or operationId (getTasks)
 *                                                   Use -m <method> to filter by HTTP method
 *                                                   Use --request-only to show only request details
 *                                                   Use --response-only to show only response details
 *                                                   Use --response <code> to show specific response (e.g. --response 200)
 *   openapi-query schema <spec> <name>              Get a specific schema/component
 *   openapi-query search <spec> <term>              Search endpoints by path/summary/operationId
 *   openapi-query tags <spec>                       List all tags with their endpoints
 *   openapi-query info <spec>                       Show API info (title, version, description)
 */

const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const openapiExtract = require('openapi-extract');

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0];
const specPath = args[1];

const VALID_COMMANDS = ['list', 'endpoint', 'schema', 'search', 'tags', 'info'];

function usage(errorMsg = null) {
  if (errorMsg) {
    console.error(`Error: ${errorMsg}\n`);
  }
  console.log(`openapi-query - Context-efficient OpenAPI spec querying for LLMs

USAGE:
  openapi-query <command> <spec> [args...]

COMMANDS:
  list <spec>                       List all endpoints (method, path, summary)
  search <spec> <term>              Search endpoints by path/summary/operationId/tags
  endpoint <spec> <path|operationId>  Extract single endpoint with resolved $refs
                                    Accepts path (/v2/tasks) or operationId (getTasks)
                                    Use -m <method> to filter by HTTP method
                                    Use --request-only to show only request details
                                    Use --response-only to show only response details
                                    Use --response <code> for specific status (e.g. --response 200)
  schema <spec> [name]              Get a specific schema, or list all if no name
  tags <spec>                       List tags with their endpoints
  info <spec>                       Show API metadata

SPEC:
  Local file path (JSON/YAML) or URL

EXAMPLES:
  openapi-query list ./openapi.json
  openapi-query search ./openapi.json webhook
  openapi-query endpoint ./openapi.json /webhooks -m POST
  openapi-query endpoint ./openapi.json createWebhook
  openapi-query endpoint ./openapi.json /webhooks -m POST --request-only
  openapi-query endpoint ./openapi.json /webhooks -m POST --response-only
  openapi-query endpoint ./openapi.json /webhooks -m POST --response 200
  openapi-query schema ./openapi.json WebhookPayload
`);
  process.exit(1);
}

function suggestCorrection(invalidCommand, specPath) {
  // Check if user swapped command and spec (common mistake)
  if (specPath && VALID_COMMANDS.includes(specPath)) {
    return `Did you mean: openapi-query ${specPath} ${invalidCommand}`;
  }

  // Check for common typos/variations
  const suggestions = {
    'list-endpoints': 'list',
    'endpoints': 'list',
    'ls': 'list',
    'find': 'search',
    'grep': 'search',
    'get': 'endpoint',
    'show': 'endpoint',
    'schemas': 'schema',
    'components': 'schema',
  };

  if (suggestions[invalidCommand]) {
    return `Did you mean: openapi-query ${suggestions[invalidCommand]} <spec>`;
  }

  return null;
}

async function loadSpec(specPath) {
  let content;

  if (specPath.startsWith('http://') || specPath.startsWith('https://')) {
    const response = await fetch(specPath);
    if (!response.ok) {
      throw new Error(`Failed to fetch spec: ${response.status} ${response.statusText}`);
    }
    content = await response.text();
  } else {
    const resolvedPath = specPath.startsWith('/') ? specPath : path.resolve(process.cwd(), specPath);
    content = fs.readFileSync(resolvedPath, 'utf8');
  }

  // Parse JSON or YAML
  try {
    return JSON.parse(content);
  } catch {
    return YAML.parse(content);
  }
}

function listEndpoints(spec) {
  const paths = spec.paths || {};
  const lines = [];

  // Header
  lines.push('METHOD  PATH                                          SUMMARY');
  lines.push('─'.repeat(80));

  for (const [pathStr, pathItem] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
    for (const method of methods) {
      if (pathItem[method]) {
        const op = pathItem[method];
        const summary = (op.summary || op.operationId || '').substring(0, 40);
        const methodPadded = method.toUpperCase().padEnd(6);
        const pathPadded = pathStr.substring(0, 45).padEnd(45);
        lines.push(`${methodPadded}  ${pathPadded} ${summary}`);
      }
    }
  }

  lines.push('');
  lines.push(`Total: ${lines.length - 3} endpoints`);

  return lines.join('\n');
}

function findEndpointByOperationId(spec, operationId) {
  const paths = spec.paths || {};
  const operationIdLower = operationId.toLowerCase();

  for (const [pathStr, pathItem] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
    for (const method of methods) {
      if (pathItem[method]) {
        const op = pathItem[method];
        if (op.operationId && op.operationId.toLowerCase() === operationIdLower) {
          return { path: pathStr, method: method };
        }
      }
    }
  }
  return null;
}

function extractEndpoint(spec, targetPath, method, filterOptions = {}) {
  // Check if targetPath is actually an operationId (doesn't start with / and doesn't contain /)
  if (!targetPath.startsWith('/') && !targetPath.includes('/')) {
    const found = findEndpointByOperationId(spec, targetPath);
    if (found) {
      targetPath = found.path;
      // Only use the found method if no method was explicitly specified
      if (!method) {
        method = found.method;
      }
    } else {
      return `Error: operationId "${targetPath}" not found in spec`;
    }
  }

  // Normalize path
  if (!targetPath.startsWith('/')) {
    targetPath = '/' + targetPath;
  }

  const options = {
    path: targetPath,
    removeDocs: true,
    removeExamples: false,  // Keep examples, they're useful for understanding
    removeExtensions: true,
    openai: true  // Makes output more LLM-friendly
  };

  if (method) {
    options.method = method.toLowerCase();
  }

  try {
    const extracted = openapiExtract.extract(spec, options);

    // Apply filters if specified
    if (filterOptions.requestOnly || filterOptions.responseOnly || filterOptions.responseCode) {
      return filterEndpointOutput(extracted, filterOptions);
    }

    return JSON.stringify(extracted, null, 2);
  } catch (err) {
    return `Error extracting endpoint: ${err.message}`;
  }
}

function filterEndpointOutput(extracted, filterOptions) {
  // Deep clone to avoid mutating original
  const result = JSON.parse(JSON.stringify(extracted));

  // Get the path and method operation
  const paths = result.paths || {};

  for (const [pathKey, pathItem] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];

    for (const method of methods) {
      if (!pathItem[method]) continue;

      const operation = pathItem[method];

      if (filterOptions.requestOnly) {
        // Keep: summary, description, operationId, tags, parameters, requestBody
        // Remove: responses
        delete operation.responses;
      } else if (filterOptions.responseOnly) {
        // Keep: summary, operationId, responses
        // Remove: parameters, requestBody
        delete operation.parameters;
        delete operation.requestBody;
        delete operation.description;
        delete operation.tags;
      } else if (filterOptions.responseCode) {
        // Keep only the specified response code
        const code = filterOptions.responseCode;
        if (operation.responses) {
          const targetResponse = operation.responses[code];
          if (targetResponse) {
            operation.responses = { [code]: targetResponse };
          } else {
            const available = Object.keys(operation.responses).join(', ');
            return `Response code "${code}" not found. Available: ${available}`;
          }
        }
        // Also remove request details when filtering to specific response
        delete operation.parameters;
        delete operation.requestBody;
        delete operation.description;
        delete operation.tags;
      }
    }
  }

  return JSON.stringify(result, null, 2);
}

function getSchema(spec, schemaName) {
  const schemas = spec.components?.schemas || spec.definitions || {};

  // Case-insensitive search
  const schemaKey = Object.keys(schemas).find(
    k => k.toLowerCase() === schemaName.toLowerCase()
  );

  if (!schemaKey) {
    const available = Object.keys(schemas).slice(0, 20).join(', ');
    return `Schema "${schemaName}" not found.\n\nAvailable schemas (first 20): ${available}${Object.keys(schemas).length > 20 ? '...' : ''}`;
  }

  const schema = schemas[schemaKey];

  // Resolve $refs within the schema
  const resolved = resolveRefs(schema, spec);

  return JSON.stringify({ [schemaKey]: resolved }, null, 2);
}

function resolveRefs(obj, spec, seen = new Set()) {
  if (!obj || typeof obj !== 'object') return obj;

  if (obj.$ref) {
    const refPath = obj.$ref;
    if (seen.has(refPath)) {
      return { $ref: refPath, _circular: true };
    }
    seen.add(refPath);

    // Parse #/components/schemas/Foo or #/definitions/Foo
    const parts = refPath.replace('#/', '').split('/');
    let resolved = spec;
    for (const part of parts) {
      resolved = resolved?.[part];
    }

    if (resolved) {
      return resolveRefs(resolved, spec, seen);
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => resolveRefs(item, spec, new Set(seen)));
  }

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = resolveRefs(value, spec, new Set(seen));
  }
  return result;
}

function searchEndpoints(spec, searchTerm) {
  const paths = spec.paths || {};
  const matches = [];
  const term = searchTerm.toLowerCase();

  for (const [pathStr, pathItem] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
    for (const method of methods) {
      if (pathItem[method]) {
        const op = pathItem[method];
        const searchable = [
          pathStr,
          op.summary || '',
          op.description || '',
          op.operationId || '',
          ...(op.tags || [])
        ].join(' ').toLowerCase();

        if (searchable.includes(term)) {
          matches.push({
            method: method.toUpperCase(),
            path: pathStr,
            summary: op.summary || '',
            operationId: op.operationId || '',
            tags: op.tags || []
          });
        }
      }
    }
  }

  if (matches.length === 0) {
    return `No endpoints found matching "${searchTerm}"`;
  }

  const lines = [`Found ${matches.length} endpoints matching "${searchTerm}":\n`];

  for (const m of matches) {
    lines.push(`${m.method.padEnd(6)}  ${m.path}`);
    if (m.operationId) {
      lines.push(`        operationId: ${m.operationId}`);
    }
    if (m.summary) {
      lines.push(`        summary: ${m.summary}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function listTags(spec) {
  const paths = spec.paths || {};
  const tagMap = new Map();

  // Collect endpoints by tag
  for (const [pathStr, pathItem] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
    for (const method of methods) {
      if (pathItem[method]) {
        const op = pathItem[method];
        const tags = op.tags || ['untagged'];
        for (const tag of tags) {
          if (!tagMap.has(tag)) {
            tagMap.set(tag, []);
          }
          tagMap.get(tag).push({
            method: method.toUpperCase(),
            path: pathStr,
            summary: op.summary || op.operationId || ''
          });
        }
      }
    }
  }

  // Format output
  const lines = [];
  const sortedTags = [...tagMap.keys()].sort();

  for (const tag of sortedTags) {
    const endpoints = tagMap.get(tag);
    lines.push(`\n## ${tag} (${endpoints.length} endpoints)`);
    for (const ep of endpoints) {
      lines.push(`  ${ep.method.padEnd(6)} ${ep.path}`);
    }
  }

  return lines.join('\n');
}

function showInfo(spec) {
  const info = spec.info || {};
  const servers = spec.servers || [];

  const lines = [
    `Title: ${info.title || 'N/A'}`,
    `Version: ${info.version || 'N/A'}`,
    `Description: ${(info.description || 'N/A').substring(0, 200)}`,
    '',
    `OpenAPI Version: ${spec.openapi || spec.swagger || 'N/A'}`,
    '',
    'Servers:'
  ];

  if (servers.length > 0) {
    for (const server of servers) {
      lines.push(`  - ${server.url}${server.description ? ` (${server.description})` : ''}`);
    }
  } else {
    lines.push('  (none specified)');
  }

  // Count stats
  const paths = spec.paths || {};
  let endpointCount = 0;
  for (const pathItem of Object.values(paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']) {
      if (pathItem[method]) endpointCount++;
    }
  }

  const schemaCount = Object.keys(spec.components?.schemas || spec.definitions || {}).length;

  lines.push('');
  lines.push(`Stats: ${endpointCount} endpoints, ${schemaCount} schemas`);

  return lines.join('\n');
}

// Main execution
async function main() {
  if (!command) {
    usage('No command provided');
  }

  // Validate command before checking spec
  if (!VALID_COMMANDS.includes(command)) {
    const suggestion = suggestCorrection(command, specPath);
    let errorMsg = `Unknown command: "${command}"`;
    if (suggestion) {
      errorMsg += `\n${suggestion}`;
    }
    errorMsg += `\nValid commands: ${VALID_COMMANDS.join(', ')}`;
    usage(errorMsg);
  }

  if (!specPath) {
    usage(`Missing spec file. Usage: openapi-query ${command} <spec-file>`);
  }

  // Check if spec file exists (for local files)
  if (!specPath.startsWith('http://') && !specPath.startsWith('https://')) {
    const resolvedPath = specPath.startsWith('/') ? specPath : path.resolve(process.cwd(), specPath);
    if (!fs.existsSync(resolvedPath)) {
      console.error(`Error: Spec file not found: ${specPath}`);
      console.error(`Resolved path: ${resolvedPath}`);
      process.exit(1);
    }
  }

  try {
    const spec = await loadSpec(specPath);

    switch (command) {
      case 'list':
        console.log(listEndpoints(spec));
        break;

      case 'endpoint': {
        const targetPath = args[2];
        if (!targetPath) {
          usage('endpoint command requires a path argument\nUsage: openapi-query endpoint <spec> <path> [-m method] [--request-only|--response-only|--response <code>]');
        }
        const methodIdx = args.indexOf('-m');
        const method = methodIdx !== -1 ? args[methodIdx + 1] : null;

        // Parse filter options
        const filterOptions = {};
        if (args.includes('--request-only')) {
          filterOptions.requestOnly = true;
        } else if (args.includes('--response-only')) {
          filterOptions.responseOnly = true;
        } else {
          const responseIdx = args.indexOf('--response');
          if (responseIdx !== -1 && args[responseIdx + 1]) {
            filterOptions.responseCode = args[responseIdx + 1];
          }
        }

        console.log(extractEndpoint(spec, targetPath, method, filterOptions));
        break;
      }

      case 'schema': {
        const schemaName = args[2];
        if (!schemaName) {
          // List all schemas
          const schemas = spec.components?.schemas || spec.definitions || {};
          console.log('Available schemas:');
          console.log(Object.keys(schemas).sort().join('\n'));
        } else {
          console.log(getSchema(spec, schemaName));
        }
        break;
      }

      case 'search': {
        const searchTerm = args[2];
        if (!searchTerm) {
          usage('search command requires a search term\nUsage: openapi-query search <spec> <term>');
        }
        console.log(searchEndpoints(spec, searchTerm));
        break;
      }

      case 'tags':
        console.log(listTags(spec));
        break;

      case 'info':
        console.log(showInfo(spec));
        break;
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { main };

if (require.main === module) {
  main();
}

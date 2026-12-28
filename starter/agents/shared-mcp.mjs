import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const profile = homedir();
const geminiConfig = resolve(process.env.GEMINI_CONFIG_DIR || join(profile, '.gemini', 'config'));
const agentsPath = resolve(process.env.AGENTS_HOME || join(profile, '.agents'));
const registryPath = join(agentsPath, 'mcp_config.json');
const antigravityMcpPath = join(geminiConfig, 'mcp_config.json');
const codexHome = resolve(process.env.CODEX_HOME || join(profile, '.codex'));
const codexPath = join(codexHome, 'config.toml');
const skillsPath = join(agentsPath, 'skills');
const skillsManifestPath = join(geminiConfig, 'skills.json');
const rulesManifestPath = join(geminiConfig, 'rules.json');
const globalRulesPath = join(agentsPath, 'AGENTS.md');
const codexRulesPath = join(codexHome, 'AGENTS.md');
const begin = '# BEGIN shared Antigravity MCP';
const end = '# END shared Antigravity MCP';
const rulesMarker = '<!-- Generated from the shared .agents/AGENTS.md. -->';

function readJson(path) {
  const source = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const withoutComments = source.replace(/"(?:\\.|[^"\\])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    (token) => token.startsWith('"') ? token : ' ');
  const withoutTrailingCommas = withoutComments.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g,
    (token) => token === ',' ? '' : token);
  try {
    return JSON.parse(withoutTrailingCommas);
  } catch {
    throw new Error(`Invalid JSON in ${basename(path)}.`);
  }
}

function serverRegistry(path = registryPath) {
  const { mcpServers } = readJson(path);
  if (!mcpServers || typeof mcpServers !== 'object' || Array.isArray(mcpServers)) {
    throw new Error('Expected an mcpServers object in the SSOT MCP configuration.');
  }
  return mcpServers;
}

async function launch(name) {
  const servers = serverRegistry();
  const server = Object.hasOwn(servers, name) && servers[name];
  if (!server?.command || server.disabled) {
    throw new Error('This MCP server has no enabled local command in the SSOT registry.');
  }

  let { command, args = [] } = server;
  if (process.platform === 'win32' && /^npx(?:\.cmd)?$/i.test(command)) {
    const npx = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');
    if (!existsSync(npx)) throw new Error('Could not locate npx next to Node.js.');
    command = process.execPath;
    args = [npx, ...args];
  }

  await new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: server.cwd,
      env: { ...process.env, ...server.env },
      stdio: 'inherit',
      windowsHide: true,
    });
    child.once('error', reject);
    child.once('exit', (code) => {
      process.exitCode = code ?? 1;
      resolvePromise();
    });
    process.once('SIGTERM', () => child.kill());
    process.once('SIGINT', () => child.kill());
  });
}

function httpSettings(name, server) {
  const url = server.url ?? server.serverUrl;
  const endpoint = URL.parse(url);
  if (!endpoint || !['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) {
    throw new Error(`Invalid HTTP endpoint for ${name}.`);
  }
  const lines = [`url = ${JSON.stringify(url)}`];
  for (const [key, headers] of [['http_headers', server.headers], ['env_http_headers', server.env_http_headers]]) {
    if (headers === undefined) continue;
    if (!headers || typeof headers !== 'object' || Array.isArray(headers)) throw new Error(`Invalid headers for ${name}.`);
    const entries = Object.entries(headers).map(([header, value]) => {
      const safe = key === 'env_http_headers' ? /^[A-Za-z_][A-Za-z0-9_]*$/.test(value)
        : /^(accept|content-type|user-agent)$/i.test(header);
      if (!safe || typeof value !== 'string' || /[\r\n]/.test(value) || !/^[a-z0-9-]+$/i.test(header)) {
        throw new Error(`Invalid header for ${name}. Use env_http_headers for credentials.`);
      }
      return JSON.stringify(header) + ' = ' + JSON.stringify(value);
    });
    lines.push(key + ' = { ' + entries.join(', ') + ' }');
  }
  return lines;
}

// Validates enabledTools/disabledTools and renders Codex TOML tool filter lines.
function toolFilterLines(name, server) {
  const hasEnabled = server.enabledTools !== undefined;
  const hasDisabled = server.disabledTools !== undefined;
  if (hasEnabled && hasDisabled) {
    throw new Error(`Invalid tool filters for ${name}: enabledTools and disabledTools are mutually exclusive.`);
  }
  if (!hasEnabled && !hasDisabled) return [];

  const list = hasEnabled ? server.enabledTools : server.disabledTools;
  const field = hasEnabled ? 'enabledTools' : 'disabledTools';
  if (!Array.isArray(list)) {
    throw new Error(`Invalid ${field} for ${name}: expected an array.`);
  }
  if (hasEnabled && list.length === 0) {
    throw new Error(`Invalid enabledTools for ${name}: cannot be empty.`);
  }
  for (const tool of list) {
    if (typeof tool !== 'string' || !/^[A-Za-z0-9_.:-]+$/.test(tool)) {
      throw new Error(`Invalid tool name in ${field} for ${name}.`);
    }
  }
  if (list.length === 0) return [];
  const tomlKey = hasEnabled ? 'enabled_tools' : 'disabled_tools';
  return [`${tomlKey} = ${JSON.stringify(list)}`];
}

// Tracks multiline TOML string state (""" or ''') across lines so marker strings inside values are ignored.
function advanceTomlMultiline(line, inMultiline) {
  let state = inMultiline;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (state) {
      if (state === '"""' && ch === '\\') { i++; continue; }
      if (line.startsWith(state, i)) { state = null; i += 2; }
      continue;
    }
    if (ch === '#') break;
    if (line.startsWith('"""', i)) { state = '"""'; i += 2; }
    else if (line.startsWith("'''", i)) { state = "'''"; i += 2; }
    else if (ch === '"') {
      while (++i < line.length && line[i] !== '"') if (line[i] === '\\') i++;
    } else if (ch === "'") {
      while (++i < line.length && line[i] !== "'");
    }
  }
  return state;
}

// Finds exact standalone marker lines outside multiline TOML strings.
function findMarkerLines(original, marker) {
  const matches = [];
  let inMultiline = null;
  let offset = 0;
  for (const part of original.matchAll(/[^\n]*(?:\n|$)/g)) {
    const raw = part[0];
    if (!raw) break;
    const withoutLf = raw.endsWith('\n') ? raw.slice(0, -1) : raw;
    const line = withoutLf.endsWith('\r') ? withoutLf.slice(0, -1) : withoutLf;
    if (!inMultiline && line === marker) {
      matches.push({ start: offset, end: offset + withoutLf.length });
    }
    inMultiline = advanceTomlMultiline(line, inMultiline);
    offset += raw.length;
  }
  return matches;
}

// Parses a TOML dotted key or table path into unquoted segments.
function parseTomlKeyPath(raw) {
  const segments = [];
  const tokenRe = /"([^"\\]*(?:\\.[^"\\]*)*)"|'([^']*)'|([A-Za-z0-9_-]+)/g;
  let pos = 0;
  while (pos < raw.length) {
    while (pos < raw.length && /\s/.test(raw[pos])) pos++;
    if (pos >= raw.length) break;
    tokenRe.lastIndex = pos;
    const match = tokenRe.exec(raw);
    if (!match || match.index !== pos) return null;
    segments.push(match[1] ?? match[2] ?? match[3]);
    pos = tokenRe.lastIndex;
    while (pos < raw.length && /\s/.test(raw[pos])) pos++;
    if (pos < raw.length) {
      if (raw[pos] !== '.') return null;
      pos++;
    }
  }
  return segments.length ? segments : null;
}

// Extracts top-level key names from a TOML inline table such as "{ exa = { ... }, \"foo\" = { ... } }".
function extractTopLevelInlineKeys(raw) {
  const keys = [];
  let depth = 0;
  let bracketDepth = 0;
  let quote = null;
  let expectKey = true;
  let keyStart = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (quote === '"' && ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (depth === 1 && bracketDepth === 0 && expectKey && keyStart === -1) keyStart = i;
      quote = ch;
      continue;
    }
    if (ch === '{') { depth++; continue; }
    if (ch === '}') {
      depth--;
      if (depth <= 0) break;
      continue;
    }
    if (ch === '[') { bracketDepth++; continue; }
    if (ch === ']') { bracketDepth--; continue; }
    if (depth !== 1 || bracketDepth !== 0) continue;
    if (expectKey) {
      if (ch === '=') {
        const parsed = parseTomlKeyPath(raw.slice(keyStart, i).trim());
        if (parsed?.[0]) keys.push(parsed[0]);
        expectKey = false;
        keyStart = -1;
      } else if (keyStart === -1 && !/\s/.test(ch)) {
        keyStart = i;
      }
    } else if (ch === ',') {
      expectKey = true;
      keyStart = -1;
    }
  }
  return keys;
}

// Collects server names already defined via [mcp_servers.<name>], [mcp_servers] keys, dotted keys, or top-level inline tables.
function findExistingCodexServers(toml) {
  const existing = new Set();
  let inMultiline = null;
  let currentSection = [];

  for (const rawLine of toml.split(/\r?\n/)) {
    if (inMultiline) {
      inMultiline = advanceTomlMultiline(rawLine, inMultiline);
      continue;
    }
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const headerMatch = trimmed.match(/^\[{1,2}\s*([^\]]+?)\s*\]{1,2}\s*(?:#.*)?$/);
    if (headerMatch) {
      const path = parseTomlKeyPath(headerMatch[1]);
      currentSection = path ?? [];
      if (currentSection[0] === 'mcp_servers' && currentSection[1]) {
        existing.add(currentSection[1]);
      }
      continue;
    }

    const eqIndex = rawLine.indexOf('=');
    if (eqIndex > 0) {
      const keyPath = parseTomlKeyPath(rawLine.slice(0, eqIndex).trim());
      if (keyPath) {
        if (currentSection.length === 1 && currentSection[0] === 'mcp_servers') {
          existing.add(keyPath[0]);
        } else if (currentSection.length === 0 && keyPath.length >= 2 && keyPath[0] === 'mcp_servers') {
          existing.add(keyPath[1]);
        } else if (currentSection.length === 0 && keyPath.length === 1 && keyPath[0] === 'mcp_servers') {
          const rhs = rawLine.slice(eqIndex + 1).trim();
          if (rhs.startsWith('{')) {
            for (const name of extractTopLevelInlineKeys(rhs)) existing.add(name);
          }
        }
      }
    }
    inMultiline = advanceTomlMultiline(rawLine, inMultiline);
  }
  return existing;
}

function managedCodexConfig(original, servers) {
  const starts = findMarkerLines(original, begin);
  const ends = findMarkerLines(original, end);
  if (starts.length > 1 || ends.length > 1) {
    throw new Error('Duplicate managed Codex block markers detected.');
  }
  if (starts.length !== ends.length || (starts.length === 1 && ends[0].start < starts[0].end)) {
    throw new Error('The existing managed Codex block is incomplete.');
  }
  const hasBlock = starts.length === 1;
  const prefix = hasBlock ? original.slice(0, starts[0].start) : original;
  const suffix = hasBlock ? original.slice(ends[0].end).replace(/^\r?\n/, '') : '';
  const rest = hasBlock ? prefix + suffix : original;
  const newline = original.includes('\r\n') ? '\r\n' : '\n';
  const existing = findExistingCodexServers(rest);
  const lines = [begin, '# Definitions are read from the shared .agents/mcp_config.json.'];
  for (const [name, server] of Object.entries(servers)) {
    if (!/^[-\w]+$/.test(name)) throw new Error('Invalid MCP server name.');
    const transports = ['command', 'url', 'serverUrl'].filter((key) => Object.hasOwn(server, key));
    if (transports.length !== 1 || !server[transports[0]]) throw new Error(`Expected one transport for ${name}.`);
    const filterLines = toolFilterLines(name, server);
    if (server.disabled) continue;
    if (existing.has(name)) throw new Error(`Codex already defines MCP server ${name}.`);
    lines.push('', `[mcp_servers.${name}]`);
    const launcherPath = process.env.SHARED_MCP_LAUNCHER || fileURLToPath(import.meta.url);
    if (server.command) lines.push(`command = ${JSON.stringify(process.execPath)}`,
      `args = ${JSON.stringify([launcherPath, '--launch', name])}`);
    else lines.push(...httpSettings(name, server));
    lines.push(...filterLines);
  }
  lines.push(end, '');
  const block = lines.join(newline);
  if (hasBlock) {
    return prefix + block + suffix;
  }
  if (!rest) return block;
  return rest + (rest.endsWith(newline) ? newline : newline + newline) + block;
}

// Writes atomically via temp file + rename (note: replaces a symlink target rather than writing through it).
function replaceFile(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, content, { flag: 'wx' });
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function readOptional(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function normalizePathForCompare(p) {
  const resolved = resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function withManifestEntry(path, entryPath) {
  const existing = readOptional(path);
  const manifest = existing === null ? {} : readJson(path);
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error(`Expected a JSON object in ${basename(path)}.`);
  }
  if (manifest.entries !== undefined && !Array.isArray(manifest.entries)) {
    throw new Error(`Expected "entries" to be an array in ${basename(path)}.`);
  }
  manifest.entries ??= [];
  const targetNorm = normalizePathForCompare(entryPath);
  if (manifest.entries.some((entry) => entry && typeof entry.path === 'string' && normalizePathForCompare(entry.path) === targetNorm)) {
    return existing;
  }
  manifest.entries.push({ path: entryPath });
  return JSON.stringify(manifest, null, 2) + '\n';
}

// Builds ~/.codex/AGENTS.md while preserving any leading DELEGATOR_HOOK block and refusing to overwrite personal rules.
function managedCodexRules(existingCodexRules, sharedRules) {
  const body = `${rulesMarker}\n\n${sharedRules.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n\s*/, '')}`;
  if (!existingCodexRules) return body;

  const hookMatch = existingCodexRules.match(
    /^(\uFEFF?\s*)(<!-- DELEGATOR_HOOK_START -->[\s\S]*?<!-- DELEGATOR_HOOK_END -->)(\r?\n*)([\s\S]*)$/
  );
  if (hookMatch) {
    const [, leading, hookBlock, separator, remainder] = hookMatch;
    const remainderCheck = remainder.replace(/^\s+/, '');
    if (remainderCheck && !remainderCheck.startsWith(rulesMarker)) {
      throw new Error('Codex already has a personal AGENTS.md. Its guidance must be preserved before syncing.');
    }
    return `${leading}${hookBlock}${separator || '\n'}${body}`;
  }

  const normalized = existingCodexRules.replace(/^\uFEFF?\s*/, '');
  if (!normalized.startsWith(rulesMarker)) {
    throw new Error('Codex already has a personal AGENTS.md. Its guidance must be preserved before syncing.');
  }
  return body;
}

function parseArgs(argv) {
  if (argv[0] === '--launch' && argv[1]) return { mode: '--launch', name: argv[1], target: 'auto' };
  let mode = null;
  let target = 'auto';
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--apply' || arg === '--check') {
      if (mode) throw new Error('Specify only one of --check or --apply.');
      mode = arg;
    } else if (arg === '--target' && argv[i + 1]) {
      target = argv[++i];
    } else if (arg.startsWith('--target=')) {
      target = arg.slice('--target='.length);
    } else {
      throw new Error(`Unknown argument: ${arg}. Usage: shared-mcp.mjs --check|--apply [--target auto|antigravity|codex|all].`);
    }
  }
  if (!mode) throw new Error('Usage: shared-mcp.mjs --check|--apply [--target auto|antigravity|codex|all].');
  if (!['auto', 'antigravity', 'codex', 'all'].includes(target)) {
    throw new Error(`Invalid --target "${target}". Expected auto, antigravity, codex, or all.`);
  }
  return { mode, target };
}

function configure(apply, target = 'auto') {
  const syncAntigravity = target === 'auto' || target === 'all' || target === 'antigravity';
  const syncCodex = target === 'all' || target === 'codex' || (target === 'auto' && existsSync(codexPath));
  const registryExists = existsSync(registryPath);
  const registrySource = registryExists ? registryPath : antigravityMcpPath;
  const servers = serverRegistry(registrySource);
  const existingCodexRules = syncCodex ? readOptional(codexRulesPath) : null;
  if (syncCodex && readOptional(join(codexHome, 'AGENTS.override.md'))?.trim()) {
    throw new Error('A Codex AGENTS.override.md would take precedence over the shared rules.');
  }
  const stagedRulesPath = join(dirname(fileURLToPath(import.meta.url)), 'AGENTS.md');
  const sharedRules = readFileSync(existsSync(globalRulesPath) ? globalRulesPath : stagedRulesPath, 'utf8');
  const registry = JSON.stringify(readJson(registrySource), null, 2) + '\n';
  const codexOriginal = syncCodex ? (readOptional(codexPath) ?? '') : '';
  const changes = [
    ...(!registryExists ? [[registryPath, registry]] : []),
    ...(syncAntigravity ? [
      [antigravityMcpPath, registry],
      [skillsManifestPath, withManifestEntry(skillsManifestPath, skillsPath)],
      [rulesManifestPath, withManifestEntry(rulesManifestPath, globalRulesPath)],
    ] : []),
    ...(syncCodex ? [
      [codexPath, managedCodexConfig(codexOriginal, servers)],
      [codexRulesPath, managedCodexRules(existingCodexRules, sharedRules)],
    ] : []),
  ].map(([path, content]) => ({ path, content, previous: readOptional(path) }))
    .filter(({ content, previous }) => content !== previous);
  const reasons = new Map([[registryPath, 'bootstrap shared registry'], [antigravityMcpPath, 'replace client registry from shared definitions'],
    [codexPath, 'refresh managed MCP registrations'], [skillsManifestPath, 'add shared skills path'],
    [rulesManifestPath, 'add shared rules path'], [codexRulesPath, 'refresh generated global rules']]);
  for (const change of changes) console.log(`SSOT -> ${change.path}: ${reasons.get(change.path)}`);
  if (!apply && changes.length) process.exitCode = 1;
  if (apply) {
    const written = [];
    try {
      for (const change of changes) {
        replaceFile(change.path, change.content);
        written.push(change);
      }
    } catch (error) {
      for (const { path, previous } of written.reverse()) {
        if (previous === null) rmSync(path, { force: true });
        else replaceFile(path, previous);
      }
      throw error;
    }
  }
  console.log(`Shared MCP registrations: ${Object.values(servers).filter((server) => !server.disabled).length}.`);
  console.log(`${changes.length} configuration files ${apply ? 'updated' : 'to update'}.`);
}

try {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.mode === '--launch') await launch(parsed.name);
  else configure(parsed.mode === '--apply', parsed.target);
} catch (error) {
  console.error(`Shared MCP: ${error.message}`);
  process.exitCode = process.argv[2] === '--launch' ? 1 : 2;
}

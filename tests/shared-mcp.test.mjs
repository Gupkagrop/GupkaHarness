import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const syncScript = fileURLToPath(new URL('../starter/agents/shared-mcp.mjs', import.meta.url));

test('auto target works on Antigravity-only profile without Codex', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-ag-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  mkdirSync(shared, { recursive: true });
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({
    mcpServers: { exa: { url: 'https://mcp.exa.ai/mcp' } },
  }));

  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  assert.equal(run('--check').status, 1);
  assert.equal(run('--apply').status, 0);
  assert.equal(run('--check').status, 0);
  assert.ok(existsSync(join(geminiCfg, 'mcp_config.json')));
  assert.equal(existsSync(codex), false);
});

test('synchronizes transports, translates enabledTools/disabledTools, and validates errors', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-both-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, codex, geminiCfg]) mkdirSync(dir, { recursive: true });
  const cfg = join(codex, 'config.toml');
  const original = '[mcp_servers.existing]\ncommand = "internal"\n';
  writeFileSync(cfg, original);
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');

  const registry = (servers) => writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: servers }));
  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  registry({
    local: { command: 'node', env: { PRIVATE: 'secret-val' } },
    remote: { url: 'https://example.org/mcp', enabledTools: ['tool_a', 'ns.tool-b:v1'] },
    off: { command: 'node', disabled: true },
  });

  const plan = run('--check');
  assert.equal(plan.status, 1);
  assert.doesNotMatch(plan.stdout, /secret-val/);
  assert.equal(run('--apply').status, 0);
  assert.equal(run('--check').status, 0);

  const rendered = readFileSync(cfg, 'utf8');
  assert.ok(rendered.startsWith(original));
  assert.match(rendered, /enabled_tools = \["tool_a","ns\.tool-b:v1"\]/);
  assert.doesNotMatch(rendered, /mcp_servers\.off/);

  registry({ bad: { command: 'node', url: 'https://example.org/mcp' } });
  assert.equal(run('--check').status, 2);

  registry({ bad: { url: 'https://example.org/mcp', enabledTools: [] } });
  assert.equal(run('--check').status, 2);
});

test('deduplicates manifest paths across slash styles and guards non-array entries', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-manifest-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, geminiCfg]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: { exa: { url: 'https://example.org/mcp' } } }));

  const altSkills = join(shared, 'skills').replace(/\\/g, '/');
  writeFileSync(join(geminiCfg, 'skills.json'), JSON.stringify({ entries: [{ path: altSkills }] }, null, 2) + '\n');

  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  assert.equal(run('--apply').status, 0);
  const skillsManifest = JSON.parse(readFileSync(join(geminiCfg, 'skills.json'), 'utf8'));
  assert.equal(skillsManifest.entries.length, 1);

  writeFileSync(join(geminiCfg, 'rules.json'), JSON.stringify({ entries: 'not-an-array' }));
  const bad = run('--check');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Expected "entries" to be an array/);
});

test('detects Codex MCP collisions in [mcp_servers] inline keys and dotted keys', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-collide-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, geminiCfg, codex]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: { exa: { url: 'https://example.org/mcp' } } }));

  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  writeFileSync(join(codex, 'config.toml'), '[mcp_servers]\nexa = { url = "https://other.example.org/mcp" }\n');
  const inlineRes = run('--check');
  assert.equal(inlineRes.status, 2);
  assert.match(inlineRes.stderr, /already defines MCP server exa/);

  writeFileSync(join(codex, 'config.toml'), 'mcp_servers.exa.url = "https://other.example.org/mcp"\n');
  const dottedRes = run('--check');
  assert.equal(dottedRes.status, 2);
  assert.match(dottedRes.stderr, /already defines MCP server exa/);

  writeFileSync(join(codex, 'config.toml'), 'mcp_servers = { exa = { url = "https://other.example.org/mcp" } }\n');
  const inlineTableRes = run('--check');
  assert.equal(inlineTableRes.status, 2);
  assert.match(inlineTableRes.stderr, /already defines MCP server exa/);
});

test('empty config.toml starts directly with managed block marker and ignores markers in multiline strings', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-multi-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, geminiCfg, codex]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: { exa: { url: 'https://example.org/mcp' } } }));
  writeFileSync(join(codex, 'config.toml'), '');

  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  assert.equal(run('--apply').status, 0);
  const emptyRendered = readFileSync(join(codex, 'config.toml'), 'utf8');
  assert.ok(emptyRendered.startsWith('# BEGIN shared Antigravity MCP\n'));

  writeFileSync(
    join(codex, 'config.toml'),
    'note = """\n# BEGIN shared Antigravity MCP\n# END shared Antigravity MCP\n"""\n'
  );
  assert.equal(run('--apply').status, 0);
  const withMultiline = readFileSync(join(codex, 'config.toml'), 'utf8');
  assert.equal((withMultiline.match(/^# BEGIN shared Antigravity MCP$/gm) || []).length, 2);
});

test('preserves BOM-prefixed DELEGATOR_HOOK and rejects personal Codex AGENTS.md', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-hook-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, codex, geminiCfg]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(codex, 'config.toml'), '');
  writeFileSync(join(shared, 'AGENTS.md'), '---\ntrigger: always_on\n---\n\n# Shared rules v1\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: { local: { command: 'node' } } }));

  const hook = '<!-- DELEGATOR_HOOK_START -->\nDelegator\n<!-- DELEGATOR_HOOK_END -->\n';
  const codexRules = join(codex, 'AGENTS.md');
  writeFileSync(codexRules, '\uFEFF' + hook);

  const run = (...args) => spawnSync(process.execPath, [syncScript, ...args], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });

  assert.equal(run('--apply').status, 0);
  const rendered = readFileSync(codexRules, 'utf8');
  assert.ok(rendered.startsWith('\uFEFF' + hook));
  assert.match(rendered, /# Shared rules v1/);

  writeFileSync(codexRules, 'Personal rules\n');
  assert.equal(run('--check').status, 2);
});

test('rejects duplicate managed block markers in config.toml', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'gh-shared-mcp-dup-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const shared = join(home, '.agents');
  const geminiCfg = join(home, '.gemini', 'config');
  const codex = join(home, '.codex');
  for (const dir of [shared, codex, geminiCfg]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(shared, 'AGENTS.md'), '# Shared rules\n');
  writeFileSync(join(shared, 'mcp_config.json'), JSON.stringify({ mcpServers: { exa: { url: 'https://example.org/mcp' } } }));
  writeFileSync(
    join(codex, 'config.toml'),
    '# BEGIN shared Antigravity MCP\n# END shared Antigravity MCP\n# BEGIN shared Antigravity MCP\n# END shared Antigravity MCP\n'
  );

  const res = spawnSync(process.execPath, [syncScript, '--check'], {
    env: { ...process.env, AGENTS_HOME: shared, GEMINI_CONFIG_DIR: geminiCfg, CODEX_HOME: codex },
    encoding: 'utf8',
  });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /Duplicate managed Codex block markers/);
});

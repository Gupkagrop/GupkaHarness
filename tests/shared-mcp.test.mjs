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

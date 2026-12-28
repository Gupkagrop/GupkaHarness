import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const bootstrapPath = fileURLToPath(new URL('../scripts/bootstrap.mjs', import.meta.url));

function makeTempProfile(t) {
  const root = mkdtempSync(join(tmpdir(), 'gupka-harness-boot-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return {
    root,
    agentsDir: join(root, '.agents'),
    geminiDir: join(root, '.gemini', 'config'),
    codexDir: join(root, '.codex'),
  };
}

function runBootstrap(profile, extraArgs = []) {
  return spawnSync(process.execPath, [
    bootstrapPath,
    '--agents-dir', profile.agentsDir,
    '--gemini-dir', profile.geminiDir,
    '--codex-dir', profile.codexDir,
    ...extraArgs,
  ], { encoding: 'utf8' });
}

test('dry-run writes zero files to disk', (t) => {
  const profile = makeTempProfile(t);
  const res = runBootstrap(profile, ['--dry-run']);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /DRY-RUN/);
  assert.equal(existsSync(profile.agentsDir), false);
  assert.equal(existsSync(profile.geminiDir), false);
  assert.equal(existsSync(profile.codexDir), false);
});

test('apply installs Antigravity-only SSOT cleanly and passes installed tests', (t) => {
  const profile = makeTempProfile(t);
  const res = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /0 configuration files to update/);

  assert.ok(existsSync(join(profile.agentsDir, 'AGENTS.md')));
  assert.ok(existsSync(join(profile.agentsDir, 'mcp_config.json')));
  assert.ok(existsSync(join(profile.agentsDir, 'skills', 'harness-ratchet', 'SKILL.md')));
  assert.ok(existsSync(join(profile.geminiDir, 'GEMINI.md')));
  assert.ok(existsSync(join(profile.geminiDir, 'hooks.json')));
  assert.ok(existsSync(join(profile.geminiDir, 'rules.json')));
  assert.ok(existsSync(join(profile.geminiDir, 'skills.json')));
  assert.equal(existsSync(profile.codexDir), false);

  const hooks = JSON.parse(readFileSync(join(profile.geminiDir, 'hooks.json'), 'utf8'));
  assert.equal(hooks['destructive-command-guard']?.enabled, true);
  assert.ok(!Object.hasOwn(hooks, 'hooks'));

  // Run the installed SSOT tests inside the temp profile.
  const testRes = spawnSync(process.execPath, [
    '--test',
    join(profile.agentsDir, 'tests', 'ssot-integrity.test.mjs'),
    join(profile.agentsDir, 'tests', 'safety-guard.test.mjs'),
  ], {
    env: {
      ...process.env,
      AGENTS_HOME: profile.agentsDir,
      GEMINI_CONFIG_DIR: profile.geminiDir,
      CODEX_HOME: profile.codexDir,
    },
    encoding: 'utf8',
  });
  assert.equal(testRes.status, 0, testRes.stdout + testRes.stderr);
});

test('apply auto-syncs Codex when ~/.codex/config.toml exists and preserves custom entries', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.codexDir, { recursive: true });
  const customToml = 'model = "custom"\n[mcp_servers.private_tool]\ncommand = "echo"\n';
  writeFileSync(join(profile.codexDir, 'config.toml'), customToml);

  const res = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(res.status, 0, res.stderr);

  const updatedToml = readFileSync(join(profile.codexDir, 'config.toml'), 'utf8');
  assert.ok(updatedToml.startsWith(customToml));
  assert.match(updatedToml, /# BEGIN shared Antigravity MCP/);
  assert.match(updatedToml, /\[mcp_servers\.exa\]/);
  assert.ok(existsSync(join(profile.codexDir, 'AGENTS.md')));
});

test('re-run preserves user edits and custom hooks; --force creates backups', (t) => {
  const profile = makeTempProfile(t);
  assert.equal(runBootstrap(profile, ['--apply', '--backup']).status, 0);

  const customAgents = '# Custom user rules\n';
  writeFileSync(join(profile.agentsDir, 'AGENTS.md'), customAgents);
  const customHooks = {
    'my-custom-hook': { enabled: true, PostToolUse: [] },
  };
  writeFileSync(join(profile.geminiDir, 'hooks.json'), JSON.stringify(customHooks, null, 2) + '\n');

  const second = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readFileSync(join(profile.agentsDir, 'AGENTS.md'), 'utf8'), customAgents);
  const mergedHooks = JSON.parse(readFileSync(join(profile.geminiDir, 'hooks.json'), 'utf8'));
  assert.equal(mergedHooks['my-custom-hook']?.enabled, true);
  assert.equal(mergedHooks['destructive-command-guard']?.enabled, true);

  const forced = runBootstrap(profile, ['--apply', '--force', '--backup']);
  assert.equal(forced.status, 0, forced.stderr);
  assert.notEqual(readFileSync(join(profile.agentsDir, 'AGENTS.md'), 'utf8'), customAgents);
  const backupRoot = join(profile.agentsDir, '.backups');
  assert.ok(existsSync(backupRoot) && readdirSync(backupRoot).length > 0);
});

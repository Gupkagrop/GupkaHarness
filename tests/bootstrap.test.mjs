import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const bootstrapPath = fileURLToPath(new URL('../scripts/bootstrap.mjs', import.meta.url));

function makeTempProfile(t, prefix = 'gupka-harness-boot-') {
  const root = mkdtempSync(join(tmpdir(), prefix));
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

function runInstalledTests(profile, testFileNames) {
  const env = {
    ...process.env,
    AGENTS_HOME: profile.agentsDir,
    GEMINI_CONFIG_DIR: profile.geminiDir,
    CODEX_HOME: profile.codexDir,
  };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [
    '--test',
    ...testFileNames.map((file) => join(profile.agentsDir, 'tests', file)),
  ], { env, encoding: 'utf8' });
}

test('dry-run writes zero files to disk and shows resolved target + sync preview', (t) => {
  const profile = makeTempProfile(t);
  const res = runBootstrap(profile, ['--dry-run']);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /DRY-RUN, target=antigravity\)/);
  assert.match(res.stdout, /Sync preview \(shared-mcp\.mjs --check\):/);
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
  const testRes = runInstalledTests(profile, ['ssot-integrity.test.mjs', 'safety-guard.test.mjs']);
  assert.equal(testRes.status, 0, testRes.stdout + testRes.stderr);
  assert.match(testRes.stdout, /pass\s+[1-9]/, 'Expected installed tests to actually execute');
});

test('preserves and backs up existing Gemini mcp_config.json when SSOT registry is missing', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.geminiDir, { recursive: true });
  const existingGeminiMcp = {
    mcpServers: {
      'my-private-server': { url: 'https://private.example.org/mcp' },
    },
  };
  writeFileSync(join(profile.geminiDir, 'mcp_config.json'), JSON.stringify(existingGeminiMcp, null, 2) + '\n');

  const dry = runBootstrap(profile, ['--dry-run']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /\[SEED\].*mcp_config\.json.*preserve existing Gemini MCP/);

  const applied = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(applied.status, 0, applied.stderr);

  const seeded = JSON.parse(readFileSync(join(profile.agentsDir, 'mcp_config.json'), 'utf8'));
  assert.ok(Object.hasOwn(seeded.mcpServers, 'my-private-server'));
  const geminiAfter = JSON.parse(readFileSync(join(profile.geminiDir, 'mcp_config.json'), 'utf8'));
  assert.ok(Object.hasOwn(geminiAfter.mcpServers, 'my-private-server'));

  const backupRoot = join(profile.agentsDir, '.backups');
  assert.ok(existsSync(backupRoot));
  const [stamp] = readdirSync(backupRoot);
  assert.ok(existsSync(join(backupRoot, stamp, 'gemini', 'mcp_config.json')));
});

test('preflight surfaces Codex conflict with exit 2 and writes zero files in dry-run and apply', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.codexDir, { recursive: true });
  writeFileSync(join(profile.codexDir, 'config.toml'), '');
  writeFileSync(join(profile.codexDir, 'AGENTS.md'), '# Personal Codex instructions\n');

  const dry = runBootstrap(profile, ['--dry-run']);
  assert.equal(dry.status, 2);
  assert.match(dry.stdout, /target=antigravity \+ codex/);
  assert.match(dry.stderr, /personal AGENTS\.md/i);

  const applied = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(applied.status, 2);
  assert.equal(existsSync(profile.agentsDir), false);
  assert.equal(existsSync(profile.geminiDir), false);
});

test('quotes safety-guard script path in hooks.json when home path contains spaces', (t) => {
  const profile = makeTempProfile(t, 'gupka harness space ');
  const res = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(res.status, 0, res.stderr);

  const hooks = JSON.parse(readFileSync(join(profile.geminiDir, 'hooks.json'), 'utf8'));
  const command = hooks['destructive-command-guard'].PreToolUse[0].hooks[0].command;
  assert.match(command, /^node ".+safety-guard\.mjs"$/);
});

test('skips non-object hooks.json safely without crashing', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.geminiDir, { recursive: true });
  for (const invalid of ['null', '"hello"', '[1,2]']) {
    writeFileSync(join(profile.geminiDir, 'hooks.json'), invalid);
    const res = runBootstrap(profile, ['--dry-run']);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /\[SKIP\].*hooks\.json.*expected a JSON object/);
  }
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
  assert.match(updatedToml, /\[mcp_servers\.deepwiki\]/);
  assert.match(updatedToml, /\[mcp_servers\.fetch\]/);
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

test('installed ssot-integrity test accepts JSONC registry and skips .DS_Store in skills/', (t) => {
  const profile = makeTempProfile(t);
  assert.equal(runBootstrap(profile, ['--apply', '--backup']).status, 0);

  writeFileSync(
    join(profile.agentsDir, 'mcp_config.json'),
    '{\n  // JSONC comment\n  "mcpServers": { "exa": { "url": "https://mcp.exa.ai/mcp", }, }\n}\n'
  );
  writeFileSync(join(profile.agentsDir, 'skills', '.DS_Store'), 'junk');

  const testRes = runInstalledTests(profile, ['ssot-integrity.test.mjs']);
  assert.equal(testRes.status, 0, testRes.stdout + testRes.stderr);
  assert.match(testRes.stdout, /pass\s+[1-9]/, 'Expected installed ssot-integrity tests to actually execute');
});

test('dry-run on already-synced Codex profile reports 0 configuration files to update', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.codexDir, { recursive: true });
  writeFileSync(join(profile.codexDir, 'config.toml'), '');

  const applied = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(applied.status, 0, applied.stderr);

  const dry = runBootstrap(profile, ['--dry-run']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /0 configuration files to update\./);
  assert.doesNotMatch(dry.stdout, /config\.toml: refresh managed MCP registrations/);
});

test('--force preflight catches starter Codex collision before overwriting and backs up changed targets', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.codexDir, { recursive: true });
  writeFileSync(join(profile.codexDir, 'config.toml'), '');
  assert.equal(runBootstrap(profile, ['--apply', '--backup']).status, 0);

  // User had custom SSOT mcp_config without deepwiki and added deepwiki directly in Codex config.toml.
  const customMcp = JSON.stringify({ mcpServers: { custom_only: { url: 'https://custom.example.org/mcp' } } }, null, 2) + '\n';
  writeFileSync(join(profile.agentsDir, 'mcp_config.json'), customMcp);
  writeFileSync(join(profile.geminiDir, 'mcp_config.json'), customMcp);
  writeFileSync(join(profile.codexDir, 'config.toml'), '[mcp_servers.deepwiki]\nurl = "https://other.example.org/mcp"\n');

  const forced = runBootstrap(profile, ['--apply', '--force', '--backup']);
  assert.equal(forced.status, 2);
  assert.match(forced.stderr, /already defines MCP server deepwiki/);
  assert.equal(readFileSync(join(profile.agentsDir, 'mcp_config.json'), 'utf8'), customMcp);

  // Without collision, --force backs up gemini/mcp_config.json and codex/AGENTS.md when starter differs.
  writeFileSync(join(profile.codexDir, 'config.toml'), '');
  writeFileSync(join(profile.codexDir, 'AGENTS.md'), '<!-- Generated from the shared .agents/AGENTS.md. -->\n\n# Old synced rules\n');
  const forcedClean = runBootstrap(profile, ['--apply', '--force', '--backup']);
  assert.equal(forcedClean.status, 0, forcedClean.stderr);
  const backupRoot = join(profile.agentsDir, '.backups');
  const stamps = readdirSync(backupRoot).sort();
  const latest = join(backupRoot, stamps[stamps.length - 1]);
  assert.ok(existsSync(join(latest, 'gemini', 'mcp_config.json')));
  assert.ok(existsSync(join(latest, 'codex', 'AGENTS.md')));
});

test('non-force preflight uses existing installed shared-mcp.mjs', (t) => {
  const profile = makeTempProfile(t);
  mkdirSync(profile.agentsDir, { recursive: true });
  writeFileSync(join(profile.agentsDir, 'shared-mcp.mjs'), 'console.error("broken installed sync"); process.exit(2);\n');
  writeFileSync(join(profile.agentsDir, 'mcp_config.json'), JSON.stringify({ mcpServers: {} }));

  const res = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /broken installed sync/);
  assert.equal(existsSync(join(profile.geminiDir, 'hooks.json')), false);
});

test('installed ssot-integrity test detects broken skill links and Antigravity plugin skill duplicates', (t) => {
  const profile = makeTempProfile(t);
  assert.equal(runBootstrap(profile, ['--apply', '--backup']).status, 0);

  // 1. Broken relative .md link inside a skill must fail.
  const brokenSkillDir = join(profile.agentsDir, 'skills', 'broken-link-skill');
  mkdirSync(brokenSkillDir, { recursive: true });
  writeFileSync(
    join(brokenSkillDir, 'SKILL.md'),
    '---\nname: broken-link-skill\ndescription: Test skill\n---\n\nSee [missing](missing.md).\n'
  );
  const brokenRes = runInstalledTests(profile, ['ssot-integrity.test.mjs']);
  assert.notEqual(brokenRes.status, 0);
  assert.match(brokenRes.stdout + brokenRes.stderr, /Broken relative Markdown link "missing\.md"/);
  rmSync(brokenSkillDir, { recursive: true, force: true });

  // 2. Global skill duplicating an Antigravity plugin skill must fail.
  const pluginSkillDir = join(profile.geminiDir, 'plugins', 'demo-plugin', 'skills', 'handoff');
  mkdirSync(pluginSkillDir, { recursive: true });
  writeFileSync(join(pluginSkillDir, 'SKILL.md'), '---\nname: handoff\ndescription: Plugin copy\n---\n');
  const dupRes = runInstalledTests(profile, ['ssot-integrity.test.mjs']);
  assert.notEqual(dupRes.status, 0);
  assert.match(dupRes.stdout + dupRes.stderr, /Global SSOT skill "handoff" duplicates Antigravity plugin "demo-plugin"/);
  rmSync(join(profile.geminiDir, 'plugins'), { recursive: true, force: true });

  // 3. Oversized SKILL.md body (> 24,000 bytes) must fail with remediation guidance.
  const bigSkillDir = join(profile.agentsDir, 'skills', 'oversized-skill');
  mkdirSync(bigSkillDir, { recursive: true });
  writeFileSync(
    join(bigSkillDir, 'SKILL.md'),
    `---\nname: oversized-skill\ndescription: Oversized test skill\n---\n\n${'x'.repeat(24100)}\n`
  );
  const bigRes = runInstalledTests(profile, ['ssot-integrity.test.mjs']);
  assert.notEqual(bigRes.status, 0);
  assert.match(bigRes.stdout + bigRes.stderr, /Antigravity preloaded limit <= 24,000 bytes/);
});

test('dry-run on symlinked profile path stays synced with Codex launcher realpath (macOS /var parity)', (t) => {
  const realRoot = mkdtempSync(join(tmpdir(), 'gupka-real-'));
  const linkHolder = mkdtempSync(join(tmpdir(), 'gupka-link-'));
  t.after(() => {
    rmSync(linkHolder, { recursive: true, force: true });
    rmSync(realRoot, { recursive: true, force: true });
  });
  const linkedRoot = join(linkHolder, 'via-link');
  symlinkSync(realRoot, linkedRoot, process.platform === 'win32' ? 'junction' : 'dir');

  const profile = {
    root: linkedRoot,
    agentsDir: join(linkedRoot, '.agents'),
    geminiDir: join(linkedRoot, '.gemini', 'config'),
    codexDir: join(linkedRoot, '.codex'),
  };
  mkdirSync(profile.codexDir, { recursive: true });
  writeFileSync(join(profile.codexDir, 'config.toml'), '');

  const applied = runBootstrap(profile, ['--apply', '--backup']);
  assert.equal(applied.status, 0, applied.stderr);

  const dry = runBootstrap(profile, ['--dry-run']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /0 configuration files to update\./);
  assert.doesNotMatch(dry.stdout, /config\.toml: refresh managed MCP registrations/);
});

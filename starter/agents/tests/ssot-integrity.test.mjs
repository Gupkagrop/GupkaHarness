import assert from 'node:assert/strict';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';

const home = homedir();
const agentsDir = process.env.AGENTS_HOME || join(home, '.agents');
const geminiConfigDir = process.env.GEMINI_CONFIG_DIR || join(home, '.gemini', 'config');

// Parses JSON or JSONC (comments and trailing commas) matching shared-mcp.mjs.
function readJsonc(filePath) {
  const source = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const withoutComments = source.replace(/"(?:\\.|[^"\\])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    (token) => token.startsWith('"') ? token : ' ');
  const withoutTrailingCommas = withoutComments.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g,
    (token) => token === ',' ? '' : token);
  return JSON.parse(withoutTrailingCommas);
}

// Recursively collects Markdown files inside a directory.
function collectMarkdownFiles(dir) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectMarkdownFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) results.push(full);
  }
  return results;
}

test('all SSOT skills are real UTF-8 directories with valid frontmatter', () => {
  const skillsDir = join(agentsDir, 'skills');
  if (!existsSync(skillsDir)) return;

  for (const name of readdirSync(skillsDir)) {
    const dirPath = join(skillsDir, name);
    const stat = lstatSync(dirPath);
    assert.ok(!stat.isSymbolicLink(), `Skill "${name}" must be a real directory, not a symlink/junction`);
    if (!stat.isDirectory()) continue;

    const skillFile = join(dirPath, 'SKILL.md');
    const raw = readFileSync(skillFile, 'utf8');
    assert.ok(!raw.startsWith('\uFEFF'), `${skillFile} must be UTF-8 without BOM`);

    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    assert.ok(fm, `${skillFile} is missing YAML frontmatter`);
    assert.match(fm[1], new RegExp(`^name:\\s*["']?${name}["']?\\s*$`, 'm'), `${skillFile} frontmatter name must match folder "${name}"`);
    assert.match(fm[1], /^description:/m, `${skillFile} frontmatter must define description`);

    // Enforce Agent Skills + Antigravity bounds: name <= 64, description <= 1024, body <= 500 lines and <= 24,000 bytes.
    assert.ok(name.length <= 64, `${skillFile}: skill name "${name}" exceeds 64 chars (${name.length}); shorten the folder/name.`);
    const descBlock = fm[1].match(/^description:\s*([>|][-+]?)\s*\r?\n((?:[ \t]+.*\r?\n?)+)/m);
    const descLine = fm[1].match(/^description:\s*(.+)$/m);
    const description = descBlock
      ? descBlock[2].split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join(' ')
      : (descLine ? descLine[1].trim().replace(/^["']|["']$/g, '') : '');
    assert.ok(
      description.length > 0 && description.length <= 1024,
      `${skillFile}: description length is ${description.length} chars (allowed 1..1024; verbose descriptions are evicted first from the 20K token customization budget).`
    );
    const body = fm[2];
    const bodyBytes = Buffer.byteLength(body, 'utf8');
    const bodyLines = body.trimEnd() ? body.trimEnd().split(/\r?\n/).length : 0;
    assert.ok(
      bodyBytes <= 24000,
      `${skillFile}: Markdown body is ${bodyBytes} bytes (Antigravity preloaded limit <= 24,000 bytes; move deep details into references/).`
    );
    assert.ok(
      bodyLines <= 500,
      `${skillFile}: Markdown body is ${bodyLines} lines (Agent Skills single-read bound <= 500 lines; offload reference tables into references/).`
    );
  }
});

test('all basic-memory notes are indexed in INDEX.md', () => {
  const memoryDir = join(agentsDir, 'memory');
  const indexPath = join(memoryDir, 'INDEX.md');
  if (!existsSync(indexPath)) return;

  const indexContent = readFileSync(indexPath, 'utf8');
  const notes = collectMarkdownFiles(memoryDir).filter((file) => basename(file) !== 'INDEX.md');
  for (const note of notes) {
    const title = basename(note, '.md');
    assert.ok(indexContent.includes(`[[${title}]]`), `Memory note "${title}" is missing from INDEX.md`);
  }
});

test('global rule files stay within strict line budgets', () => {
  const agentsFile = join(agentsDir, 'AGENTS.md');
  const agentsLines = readFileSync(agentsFile, 'utf8').trimEnd().split(/\r?\n/).length;
  assert.ok(agentsLines <= 80, `AGENTS.md has ${agentsLines} lines (budget <= 80)`);

  const geminiFile = join(geminiConfigDir, 'GEMINI.md');
  if (existsSync(geminiFile)) {
    const geminiLines = readFileSync(geminiFile, 'utf8').trimEnd().split(/\r?\n/).length;
    assert.ok(geminiLines <= 30, `GEMINI.md has ${geminiLines} lines (budget <= 30)`);
  }
});

test('SSOT mcp_config.json uses canonical url fields and pinned versions', () => {
  const cfg = readJsonc(join(agentsDir, 'mcp_config.json'));
  const servers = cfg.mcpServers ?? {};

  for (const [name, spec] of Object.entries(servers)) {
    assert.ok(!Object.hasOwn(spec, 'serverUrl'), `MCP "${name}" must use canonical "url", not legacy "serverUrl"`);
    const args = Array.isArray(spec.args) ? spec.args : [];
    for (const arg of args) {
      assert.doesNotMatch(String(arg), /@latest\b/i, `MCP "${name}" must pin an exact version instead of @latest`);
    }
    if (spec.command === 'uvx') {
      const pyIdx = args.indexOf('--python');
      assert.ok(pyIdx !== -1 && args[pyIdx + 1] === '3.12', `uvx MCP "${name}" must pin --python 3.12`);
      assert.ok(args.some((arg) => /==\d/.test(String(arg))), `uvx MCP "${name}" must pin an exact package version (pkg==x.y.z)`);
    }
  }
});

test('Antigravity hooks.json uses top-level named keys when present', () => {
  const hooksPath = join(geminiConfigDir, 'hooks.json');
  if (!existsSync(hooksPath)) return;

  const hooks = readJsonc(hooksPath);
  assert.ok(!Object.hasOwn(hooks, 'hooks'), 'Antigravity hooks.json must NOT wrap entries inside top-level "hooks"');
  if (Object.hasOwn(hooks, 'destructive-command-guard')) {
    assert.equal(hooks['destructive-command-guard']?.enabled, true, 'destructive-command-guard must be enabled');
  }
});

test('SSOT skills have valid relative Markdown links and do not duplicate Antigravity plugin skills', () => {
  const skillsDir = join(agentsDir, 'skills');
  if (!existsSync(skillsDir)) return;

  const globalSkills = readdirSync(skillsDir).filter((name) => {
    const stat = lstatSync(join(skillsDir, name));
    return stat.isDirectory() && !stat.isSymbolicLink();
  });

  // Verify relative .md links outside fenced code blocks in every SKILL.md.
  const linkRegex = /\[[^\]]+\]\(([^)#\s]+)(?:#[^)]+)?\)/g;
  for (const name of globalSkills) {
    const skillFile = join(skillsDir, name, 'SKILL.md');
    const stripped = readFileSync(skillFile, 'utf8').replace(/```[\s\S]*?```/g, '');
    for (const match of stripped.matchAll(linkRegex)) {
      const target = match[1];
      if (!target.endsWith('.md')) continue;
      if (/^(?:https?:|mailto:|file:)/i.test(target) || /[<>{}]/.test(target)) continue;
      const resolved = resolve(dirname(skillFile), target);
      assert.ok(existsSync(resolved), `Broken relative Markdown link "${target}" in ${skillFile}`);
    }
  }

  // Ensure global SSOT skills do not duplicate installed Antigravity plugin skills.
  const pluginsDir = join(geminiConfigDir, 'plugins');
  if (!existsSync(pluginsDir)) return;

  const pluginSkills = new Map();
  for (const plugin of readdirSync(pluginsDir, { withFileTypes: true })) {
    if (!plugin.isDirectory()) continue;
    const nestedSkills = join(pluginsDir, plugin.name, 'skills');
    if (!existsSync(nestedSkills)) continue;
    for (const entry of readdirSync(nestedSkills, { withFileTypes: true })) {
      if (entry.isDirectory()) pluginSkills.set(entry.name, plugin.name);
    }
  }

  for (const name of globalSkills) {
    assert.ok(
      !pluginSkills.has(name),
      `Global SSOT skill "${name}" duplicates Antigravity plugin "${pluginSkills.get(name)}" skill`
    );
  }
});

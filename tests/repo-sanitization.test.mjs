import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const selfPath = fileURLToPath(import.meta.url);

function collectFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

test('repository contains zero personal leaks, secrets, or UTF-8 BOMs', () => {
  const forbidden = [
    new RegExp('C:/Users/' + 'denis', 'i'),
    new RegExp('C:\\\\Users\\\\' + 'denis', 'i'),
    new RegExp('Ден' + 'ис', 'i'),
    new RegExp('Gupka' + 'Mentor', 'i'),
    new RegExp('gupka-' + 'repo', 'i'),
    new RegExp('lazy' + 'web', 'i'),
    new RegExp('gh' + 'o_[A-Za-z0-9]{20,}'),
    new RegExp('sk' + '-[A-Za-z0-9]{20,}'),
    new RegExp('Bear' + 'er\\s+[A-Za-z0-9._-]{16,}'),
  ];

  for (const file of collectFiles(repoRoot)) {
    const raw = readFileSync(file, 'utf8');
    assert.ok(!raw.startsWith('\uFEFF'), `BOM detected in ${file}`);
    if (resolve(file) === resolve(selfPath)) continue;
    for (const pattern of forbidden) {
      assert.doesNotMatch(raw, pattern, `Forbidden pattern ${pattern} found in ${file}`);
    }
  }
});

test('starter rule files obey strict line budgets', () => {
  const agentsLines = readFileSync(join(repoRoot, 'starter', 'agents', 'AGENTS.md'), 'utf8').trimEnd().split(/\r?\n/).length;
  const geminiLines = readFileSync(join(repoRoot, 'starter', 'gemini', 'GEMINI.md'), 'utf8').trimEnd().split(/\r?\n/).length;
  const repoAgentsLines = readFileSync(join(repoRoot, 'AGENTS.md'), 'utf8').trimEnd().split(/\r?\n/).length;

  assert.ok(agentsLines <= 80, `starter/agents/AGENTS.md has ${agentsLines} lines (budget <= 80)`);
  assert.ok(geminiLines <= 30, `starter/gemini/GEMINI.md has ${geminiLines} lines (budget <= 30)`);
  assert.ok(repoAgentsLines <= 80, `AGENTS.md has ${repoAgentsLines} lines (budget <= 80)`);
});

test('all 5 bundled starter skills have valid YAML frontmatter matching directory name', () => {
  const skillsDir = join(repoRoot, 'starter', 'agents', 'skills');
  const names = readdirSync(skillsDir).sort();
  assert.deepEqual(names, [
    'find-skills',
    'handoff',
    'harness-ratchet',
    'pre-commit-verify',
    'project-harness-init',
  ]);

  for (const name of names) {
    const skillPath = join(skillsDir, name, 'SKILL.md');
    const raw = readFileSync(skillPath, 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(fm, `${skillPath} missing YAML frontmatter`);
    assert.match(fm[1], new RegExp(`^name:\\s*${name}\\s*$`, 'm'), `${skillPath} frontmatter name mismatch`);
    assert.match(fm[1], /^description:/m, `${skillPath} missing description`);
  }
});

test('all relative Markdown links in README, AGENT_SETUP, and docs resolve to real files', () => {
  const docs = [
    join(repoRoot, 'README.md'),
    join(repoRoot, 'README.ru.md'),
    join(repoRoot, 'AGENT_SETUP.md'),
    ...readdirSync(join(repoRoot, 'docs'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => join(repoRoot, 'docs', f)),
  ];

  const linkRegex = /\[[^\]]+\]\(([^)#\s]+)(?:#[^)]+)?\)/g;
  for (const file of docs) {
    const content = readFileSync(file, 'utf8');
    for (const match of content.matchAll(linkRegex)) {
      const target = match[1];
      if (/^(?:https?:|mailto:)/i.test(target)) continue;
      const resolved = resolve(dirname(file), target);
      assert.ok(existsSync(resolved), `Broken link "${target}" in ${file}`);
    }
  }
});

test('executable node commands use "$HOME/.agents/" instead of unexpanded "~" for Windows PowerShell safety', () => {
  const unexpandedTilde = /node\s+(?:--test\s+)?~\/\.agents\//;
  for (const file of collectFiles(repoRoot)) {
    if (resolve(file) === resolve(selfPath)) continue;
    const raw = readFileSync(file, 'utf8');
    assert.doesNotMatch(
      raw,
      unexpandedTilde,
      `Found unexpanded "~" in node command in ${file}; use "$HOME/.agents/..." instead`
    );
  }
});

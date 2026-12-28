import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { evaluateCommand } from '../starter/agents/scripts/safety-guard.mjs';

const guardPath = fileURLToPath(new URL('../starter/agents/scripts/safety-guard.mjs', import.meta.url));

test('flags destructive git, SQL, and recursive delete commands with force_ask', () => {
  const dangerous = [
    'git push --force origin main',
    'git push -f',
    'git reset --hard HEAD~1',
    'git clean -fd',
    'psql -c "DROP TABLE users;"',
    'TRUNCATE TABLE sessions;',
    'rm -rf ./src',
    'Remove-Item -Recurse -Force ./dist',
  ];

  for (const cmd of dangerous) {
    const res = evaluateCommand(cmd);
    assert.equal(res.decision, 'force_ask', `Expected force_ask for: ${cmd}`);
  }
});

test('allows safe commands and scratch/tmp recursive cleanup', () => {
  const safe = [
    'git status',
    'git push --force-with-lease origin feat/test',
    'npm test',
    'rm -rf /tmp/build-cache',
    'Remove-Item -Recurse -Force ./scratch/old-run',
    '',
  ];

  for (const cmd of safe) {
    assert.deepEqual(evaluateCommand(cmd), {}, `Expected {} for: ${cmd}`);
  }
});

test('CLI handles valid PreToolUse payloads and fails open on malformed JSON', () => {
  const blocked = spawnSync(process.execPath, [guardPath], {
    input: JSON.stringify({ toolCall: { args: { CommandLine: 'git reset --hard' } } }),
    encoding: 'utf8',
  });
  assert.equal(blocked.status, 0);
  assert.equal(JSON.parse(blocked.stdout).decision, 'force_ask');

  const malformed = spawnSync(process.execPath, [guardPath], {
    input: '{not valid json',
    encoding: 'utf8',
  });
  assert.equal(malformed.status, 0);
  assert.deepEqual(JSON.parse(malformed.stdout), {});
});

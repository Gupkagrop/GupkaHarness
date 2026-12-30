import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { evaluateCommand } from '../starter/agents/scripts/safety-guard.mjs';

const guardPath = fileURLToPath(new URL('../starter/agents/scripts/safety-guard.mjs', import.meta.url));

test('flags destructive git, SQL, and recursive delete commands with force_ask', () => {
  const dangerous = [
    'git push --force origin main',
    'git push -f',
    'git push -uf origin main',
    'git push --force-with-lease --force origin main',
    'git push origin +main',
    'git push --force-with-lease origin +HEAD:main',
    'git -C repo push --force origin main',
    'git -C repo reset --hard HEAD~1',
    'git reset --hard HEAD~1',
    'git clean -fd',
    'git -C repo clean -fdx',
    'psql -c "DROP TABLE users;"',
    'TRUNCATE TABLE sessions;',
    'TRUNCATE sessions',
    'rm -rf ./src',
    'rm -r -f ./src',
    'rm --recursive --force ./src',
    'rm -rf /tmp/x; rm -rf ./src',
    'rm -rf ./src /tmp/x',
    'rm -rf /tmp ~',
    'rm -rf "/tmp/temp files/../project"',
    'rm -Recurse -Force ./dist',
    'ri -r ./dist',
    'Remove-Item -Recurse -Force ./dist',
    'Remove-Item ./dist -r',
    'Remove-Item -Recurse -Force C:/proj # tmp',
    'Remove-Item -Path ./src,/tmp/x -Recurse',
    'rd /s /q dist',
    'rmdir /s /q dist',
    'del /s /q C:\\proj\\*',
    'erase /s /q dist',
    'git status & git reset --hard',
    'bash -c "rm -rf ./src"',
    "sh -c 'git reset --hard'",
    'cmd /c "rd /s /q C:\\proj"',
    'pwsh -c "git push -f"',
    'powershell -Command "Remove-Item -Recurse -Force ./src"',
    'echo $(rm -rf ./src)',
    '(rm -rf ./src)',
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
    'git -C repo push --force-with-lease origin feat/test',
    'npm test',
    'truncate -s 0 app.log',
    'git commit -m "fix: truncate long log lines"',
    'git commit -m "docs: explain DROP TABLE safely"',
    'Remove-Item ./file.txt -Force',
    'Remove-Item ./file.txt -ErrorAction SilentlyContinue',
    'del -Force ./file.txt',
    'rm -rf /tmp/build-cache',
    'rm -r -f /tmp/build-cache',
    'Remove-Item -Recurse -Force ./scratch/old-run',
    'rd /s /q ./tmp/cache',
    'node script.mjs 2>&1',
    '',
  ];

  for (const cmd of safe) {
    assert.deepEqual(evaluateCommand(cmd), {}, `Expected {} for: ${cmd}`);
  }
});

test('CLI handles valid PreToolUse payloads, symlink/junction paths, and fails safe on malformed JSON', (t) => {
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
  assert.equal(JSON.parse(malformed.stdout).decision, 'force_ask');

  // Verify direct execution works when invoked through a symlink or NTFS junction.
  const tempRoot = mkdtempSync(join(tmpdir(), 'gh-guard-link-'));
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));
  const scriptsDir = fileURLToPath(new URL('../starter/agents/scripts', import.meta.url));
  const linkDir = join(tempRoot, 'linked scripts');
  symlinkSync(scriptsDir, linkDir, process.platform === 'win32' ? 'junction' : 'dir');
  const linkedGuard = join(linkDir, 'safety-guard.mjs');
  const throughLink = spawnSync(process.execPath, [linkedGuard], {
    input: JSON.stringify({ toolCall: { args: { CommandLine: 'rm -rf ./src' } } }),
    encoding: 'utf8',
  });
  assert.equal(throughLink.status, 0);
  assert.equal(JSON.parse(throughLink.stdout).decision, 'force_ask');
});

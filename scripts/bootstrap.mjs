import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const starterAgentsDir = join(repoRoot, 'starter', 'agents');
const starterGeminiDir = join(repoRoot, 'starter', 'gemini');

function parseArgs(argv) {
  const opts = {
    apply: false,
    backup: true,
    force: false,
    target: 'auto',
    skipSkills: false,
    skipHooks: false,
    agentsDir: process.env.AGENTS_HOME || join(homedir(), '.agents'),
    geminiDir: process.env.GEMINI_CONFIG_DIR || join(homedir(), '.gemini', 'config'),
    codexDir: process.env.CODEX_HOME || join(homedir(), '.codex'),
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.apply = false;
    else if (arg === '--apply') opts.apply = true;
    else if (arg === '--backup') opts.backup = true;
    else if (arg === '--no-backup') opts.backup = false;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--skip-skills') opts.skipSkills = true;
    else if (arg === '--skip-hooks') opts.skipHooks = true;
    else if (arg === '--target' && argv[i + 1]) opts.target = argv[++i];
    else if (arg.startsWith('--target=')) opts.target = arg.slice('--target='.length);
    else if (arg === '--agents-dir' && argv[i + 1]) opts.agentsDir = resolve(argv[++i]);
    else if (arg === '--gemini-dir' && argv[i + 1]) opts.geminiDir = resolve(argv[++i]);
    else if (arg === '--codex-dir' && argv[i + 1]) opts.codexDir = resolve(argv[++i]);
    else {
      throw new Error(
        `Unknown argument: ${arg}\nUsage: bootstrap.mjs [--dry-run|--apply] [--backup|--no-backup] [--force] [--target auto|antigravity|codex|all] [--skip-skills] [--skip-hooks] [--agents-dir <path>] [--gemini-dir <path>] [--codex-dir <path>]`
      );
    }
  }

  if (!['auto', 'antigravity', 'codex', 'all'].includes(opts.target)) {
    throw new Error(`Invalid --target "${opts.target}". Expected auto, antigravity, codex, or all.`);
  }
  return opts;
}

function collectFiles(rootDir, currentDir = rootDir) {
  const files = [];
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const full = join(currentDir, entry.name);
    if (entry.isDirectory()) files.push(...collectFiles(rootDir, full));
    else if (entry.isFile()) files.push(relative(rootDir, full));
  }
  return files;
}

function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function toForwardSlashes(p) {
  return p.replace(/\\/g, '/');
}

function buildSafetyHookEntry(agentsDir) {
  const guardPath = toForwardSlashes(join(agentsDir, 'scripts', 'safety-guard.mjs'));
  return {
    enabled: true,
    PreToolUse: [
      {
        matcher: 'run_command',
        hooks: [
          {
            type: 'command',
            command: `node ${guardPath}`,
            timeout: 5,
          },
        ],
      },
    ],
  };
}

function backupFile(srcPath, label, backupRoot, backupState) {
  if (!backupState.enabled) return;
  const dest = join(backupRoot, label);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(srcPath, dest);
  backupState.count++;
}

function planCopy(src, dest, label, opts, backupRoot, backupState, actions) {
  const content = readFileSync(src);
  if (!existsSync(dest)) {
    actions.push({ action: 'CREATE', target: dest });
    if (opts.apply) {
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content);
    }
    return;
  }

  const existing = readFileSync(dest);
  if (Buffer.compare(existing, content) === 0) {
    actions.push({ action: 'UNCHANGED', target: dest });
    return;
  }

  if (!opts.force) {
    actions.push({ action: 'SKIP', target: dest, note: 'exists (use --force to replace)' });
    return;
  }

  actions.push({ action: opts.backup ? 'BACKUP+UPDATE' : 'UPDATE', target: dest });
  if (opts.apply) {
    backupFile(dest, label, backupRoot, backupState);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
}

function mergeAntigravityHooks(opts, backupRoot, backupState, actions) {
  const hooksPath = join(opts.geminiDir, 'hooks.json');
  const guardKey = 'destructive-command-guard';
  const guardEntry = buildSafetyHookEntry(opts.agentsDir);

  if (!existsSync(hooksPath)) {
    const next = JSON.stringify({ [guardKey]: guardEntry }, null, 2) + '\n';
    actions.push({ action: 'CREATE', target: hooksPath });
    if (opts.apply) {
      mkdirSync(dirname(hooksPath), { recursive: true });
      writeFileSync(hooksPath, next, 'utf8');
    }
    return;
  }

  const raw = readFileSync(hooksPath, 'utf8').replace(/^\uFEFF/, '');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    actions.push({ action: 'SKIP', target: hooksPath, note: 'invalid JSON — fix manually' });
    return;
  }

  if (parsed && typeof parsed === 'object' && Object.hasOwn(parsed, 'hooks')) {
    actions.push({ action: 'SKIP', target: hooksPath, note: 'legacy top-level "hooks" wrapper detected' });
    return;
  }

  const hasGuard = Object.hasOwn(parsed, guardKey);
  if (hasGuard && !opts.force) {
    const same = JSON.stringify(parsed[guardKey]) === JSON.stringify(guardEntry);
    actions.push({
      action: same ? 'UNCHANGED' : 'SKIP',
      target: hooksPath,
      note: same ? undefined : `${guardKey} exists (use --force to replace)`,
    });
    return;
  }

  const merged = { ...parsed, [guardKey]: guardEntry };
  const next = JSON.stringify(merged, null, 2) + '\n';
  actions.push({ action: hasGuard ? (opts.backup ? 'BACKUP+UPDATE' : 'UPDATE') : 'MERGE', target: hooksPath });
  if (opts.apply) {
    backupFile(hooksPath, 'gemini/hooks.json', backupRoot, backupState);
    writeFileSync(hooksPath, next, 'utf8');
  }
}

function runSyncEngine(opts) {
  const syncScript = join(opts.agentsDir, 'shared-mcp.mjs');
  const env = {
    ...process.env,
    AGENTS_HOME: opts.agentsDir,
    GEMINI_CONFIG_DIR: opts.geminiDir,
    CODEX_HOME: opts.codexDir,
  };

  const applyRes = spawnSync(process.execPath, [syncScript, '--apply', '--target', opts.target], {
    env,
    encoding: 'utf8',
  });
  if (applyRes.stdout) process.stdout.write(applyRes.stdout);
  if (applyRes.status !== 0) {
    if (applyRes.stderr) process.stderr.write(applyRes.stderr);
    throw new Error(`shared-mcp.mjs --apply failed with exit code ${applyRes.status}.`);
  }

  const checkRes = spawnSync(process.execPath, [syncScript, '--check', '--target', opts.target], {
    env,
    encoding: 'utf8',
  });
  if (checkRes.stdout) process.stdout.write(checkRes.stdout);
  if (checkRes.status !== 0) {
    if (checkRes.stderr) process.stderr.write(checkRes.stderr);
    throw new Error(`shared-mcp.mjs --check failed with exit code ${checkRes.status}.`);
  }
}

function printSummary(opts, actions, backupRoot, backupState) {
  const counts = { CREATE: 0, MERGE: 0, UPDATE: 0, 'BACKUP+UPDATE': 0, SKIP: 0, UNCHANGED: 0 };
  console.log(`\nGupkaHarness bootstrap (${opts.apply ? 'APPLY' : 'DRY-RUN'}, target=${opts.target}):`);
  for (const item of actions) {
    counts[item.action] = (counts[item.action] ?? 0) + 1;
    if (item.action === 'UNCHANGED') continue;
    const suffix = item.note ? ` — ${item.note}` : '';
    console.log(`  [${item.action}] ${item.target}${suffix}`);
  }
  console.log(
    `\nSummary: CREATE=${counts.CREATE}, MERGE=${counts.MERGE}, UPDATE=${counts.UPDATE + counts['BACKUP+UPDATE']}, SKIP=${counts.SKIP}, UNCHANGED=${counts.UNCHANGED}`
  );
  if (opts.apply && backupState.count > 0) {
    console.log(`Backups saved (${backupState.count} file(s)): ${backupRoot}`);
  }
  if (!opts.apply) {
    console.log('Dry-run only — no files were written. Re-run with --apply --backup to install.');
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const backupRoot = join(opts.agentsDir, '.backups', formatTimestamp());
  const backupState = { enabled: opts.apply && opts.backup, count: 0 };
  const actions = [];

  const syncAntigravity = opts.target === 'auto' || opts.target === 'all' || opts.target === 'antigravity';
  const agentFiles = collectFiles(starterAgentsDir).filter((rel) => {
    if (!opts.skipSkills) return true;
    return !toForwardSlashes(rel).startsWith('skills/');
  });

  for (const rel of agentFiles) {
    planCopy(join(starterAgentsDir, rel), join(opts.agentsDir, rel), join('agents', rel), opts, backupRoot, backupState, actions);
  }

  if (syncAntigravity) {
    for (const rel of collectFiles(starterGeminiDir)) {
      planCopy(join(starterGeminiDir, rel), join(opts.geminiDir, rel), join('gemini', rel), opts, backupRoot, backupState, actions);
    }
    if (!opts.skipHooks) {
      mergeAntigravityHooks(opts, backupRoot, backupState, actions);
    }
  }

  printSummary(opts, actions, backupRoot, backupState);

  if (opts.apply) {
    console.log('\nRunning shared-mcp.mjs sync & check:');
    runSyncEngine(opts);
  }
}

try {
  main();
} catch (error) {
  console.error(`GupkaHarness bootstrap error: ${error.message}`);
  process.exitCode = 1;
}

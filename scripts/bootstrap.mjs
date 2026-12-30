import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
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
    agentsDir: resolve(process.env.AGENTS_HOME || join(homedir(), '.agents')),
    geminiDir: resolve(process.env.GEMINI_CONFIG_DIR || join(homedir(), '.gemini', 'config')),
    codexDir: resolve(process.env.CODEX_HOME || join(homedir(), '.codex')),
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
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
}

function makeBackupRoot(agentsDir) {
  const base = join(agentsDir, '.backups', formatTimestamp());
  return existsSync(base) ? `${base}-${randomUUID().slice(0, 8)}` : base;
}

function toForwardSlashes(p) {
  return p.replace(/\\/g, '/');
}

// Resolves symlinks on the nearest existing ancestor so launcher paths match Node's import.meta.url on macOS (/var -> /private/var).
function resolveRealPath(targetPath) {
  const abs = resolve(targetPath);
  const trailing = [];
  let current = abs;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return abs;
    trailing.unshift(basename(current));
    current = parent;
  }
  return join(realpathSync(current), ...trailing);
}

function resolveTargets(opts) {
  const syncAntigravity = opts.target === 'auto' || opts.target === 'all' || opts.target === 'antigravity';
  const syncCodex = opts.target === 'all' || opts.target === 'codex' || (opts.target === 'auto' && existsSync(join(opts.codexDir, 'config.toml')));
  const names = [
    ...(syncAntigravity ? ['antigravity'] : []),
    ...(syncCodex ? ['codex'] : []),
  ];
  return { syncAntigravity, syncCodex, label: names.join(' + ') };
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
            command: `node ${JSON.stringify(guardPath)}`,
            timeout: 5,
          },
        ],
      },
    ],
  };
}

function backupFile(srcPath, label, backupRoot, backupState) {
  if (!backupState.enabled || !existsSync(srcPath)) return;
  const key = resolve(srcPath);
  if (backupState.files.has(key)) return;
  const dest = join(backupRoot, label);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(srcPath, dest);
  backupState.files.add(key);
  backupState.count++;
}

function planMcpRegistry(src, dest, opts, backupRoot, backupState, actions) {
  const geminiMcpPath = join(opts.geminiDir, 'mcp_config.json');
  if (!existsSync(dest) && existsSync(geminiMcpPath)) {
    actions.push({
      action: 'SEED',
      target: dest,
      note: 'preserve existing Gemini MCP (legacy serverUrl/@latest entries may be flagged by ssot-integrity.test.mjs)',
    });
    if (opts.apply) {
      backupFile(geminiMcpPath, 'gemini/mcp_config.json', backupRoot, backupState);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, readFileSync(geminiMcpPath));
    }
    return;
  }
  planCopy(src, dest, join('agents', 'mcp_config.json'), opts, backupRoot, backupState, actions);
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

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    actions.push({ action: 'SKIP', target: hooksPath, note: 'expected a JSON object — fix manually' });
    return;
  }

  if (Object.hasOwn(parsed, 'hooks')) {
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

function runSyncPreflight(opts) {
  const starterSyncScript = join(starterAgentsDir, 'shared-mcp.mjs');
  const installedSyncScript = join(opts.agentsDir, 'shared-mcp.mjs');
  const useInstalledScript = !opts.force && existsSync(installedSyncScript);
  const preflightScript = useInstalledScript ? installedSyncScript : starterSyncScript;
  const agentsMcpPath = join(opts.agentsDir, 'mcp_config.json');
  const geminiMcpPath = join(opts.geminiDir, 'mcp_config.json');
  const needsStage = opts.force || (!existsSync(agentsMcpPath) && !existsSync(geminiMcpPath));
  let stagedDir = null;
  try {
    let checkAgentsDir = opts.agentsDir;
    if (needsStage) {
      stagedDir = mkdtempSync(join(tmpdir(), 'gupka-preflight-'));
      const mcpSource = !existsSync(agentsMcpPath) && existsSync(geminiMcpPath)
        ? geminiMcpPath
        : join(starterAgentsDir, 'mcp_config.json');
      writeFileSync(join(stagedDir, 'mcp_config.json'), readFileSync(mcpSource));
      writeFileSync(join(stagedDir, 'AGENTS.md'), readFileSync(join(starterAgentsDir, 'AGENTS.md')));
      checkAgentsDir = stagedDir;
    }
    const env = {
      ...process.env,
      AGENTS_HOME: checkAgentsDir,
      GEMINI_CONFIG_DIR: opts.geminiDir,
      CODEX_HOME: opts.codexDir,
    };
    if (!useInstalledScript) {
      env.SHARED_MCP_LAUNCHER = resolveRealPath(installedSyncScript);
    }
    const res = spawnSync(process.execPath, [preflightScript, '--check', '--target', opts.target], {
      env,
      encoding: 'utf8',
    });
    const stdout = stagedDir && res.stdout ? res.stdout.replaceAll(stagedDir, opts.agentsDir) : (res.stdout || '');
    const stderr = stagedDir && res.stderr ? res.stderr.replaceAll(stagedDir, opts.agentsDir) : (res.stderr || '');
    return { status: res.status ?? 2, stdout, stderr };
  } finally {
    if (stagedDir) rmSync(stagedDir, { recursive: true, force: true });
  }
}

function backupSyncTargets(opts, targets, preflight, backupRoot, backupState) {
  if (!backupState.enabled) return;
  const candidates = [
    ...(targets.syncAntigravity ? [
      [join(opts.geminiDir, 'mcp_config.json'), 'gemini/mcp_config.json'],
      [join(opts.geminiDir, 'rules.json'), 'gemini/rules.json'],
      [join(opts.geminiDir, 'skills.json'), 'gemini/skills.json'],
    ] : []),
    ...(targets.syncCodex ? [
      [join(opts.codexDir, 'config.toml'), 'codex/config.toml'],
      [join(opts.codexDir, 'AGENTS.md'), 'codex/AGENTS.md'],
    ] : []),
  ];
  const plannedPaths = new Set();
  for (const line of preflight.stdout.split(/\r?\n/)) {
    const m = line.match(/^SSOT -> (.+?): /);
    if (m) plannedPaths.add(resolve(m[1]));
  }
  for (const [srcPath, label] of candidates) {
    if (plannedPaths.has(resolve(srcPath))) {
      backupFile(srcPath, label, backupRoot, backupState);
    }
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

function printSummary(opts, targets, actions, backupRoot, backupState, preflight) {
  const counts = { CREATE: 0, SEED: 0, MERGE: 0, UPDATE: 0, 'BACKUP+UPDATE': 0, SKIP: 0, UNCHANGED: 0 };
  console.log(`\nGupkaHarness bootstrap (${opts.apply ? 'APPLY' : 'DRY-RUN'}, target=${targets.label}):`);
  for (const item of actions) {
    counts[item.action] = (counts[item.action] ?? 0) + 1;
    if (item.action === 'UNCHANGED') continue;
    const suffix = item.note ? ` — ${item.note}` : '';
    console.log(`  [${item.action}] ${item.target}${suffix}`);
  }
  console.log(
    `\nSummary: CREATE=${counts.CREATE}, SEED=${counts.SEED}, MERGE=${counts.MERGE}, UPDATE=${counts.UPDATE + counts['BACKUP+UPDATE']}, SKIP=${counts.SKIP}, UNCHANGED=${counts.UNCHANGED}`
  );
  if (opts.apply && backupState.count > 0) {
    console.log(`Backups saved (${backupState.count} file(s)): ${backupRoot}`);
  }
  if (!opts.apply) {
    console.log('\nSync preview (shared-mcp.mjs --check):');
    if (preflight.stdout) process.stdout.write(preflight.stdout);
    if (preflight.status === 2) {
      if (preflight.stderr) process.stderr.write(preflight.stderr);
    } else {
      console.log('Dry-run only — no files were written. Re-run with --apply --backup to install.');
    }
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targets = resolveTargets(opts);
  const preflight = runSyncPreflight(opts);

  if (preflight.status === 2) {
    console.log(`\nGupkaHarness bootstrap (${opts.apply ? 'APPLY' : 'DRY-RUN'}, target=${targets.label}):`);
    console.error('Sync preflight failed — no files were written.');
    if (preflight.stderr) process.stderr.write(preflight.stderr);
    process.exitCode = 2;
    return;
  }

  const backupRoot = makeBackupRoot(opts.agentsDir);
  const backupState = { enabled: opts.apply && opts.backup, count: 0, files: new Set() };
  const actions = [];

  const agentFiles = collectFiles(starterAgentsDir).filter((rel) => {
    if (!opts.skipSkills) return true;
    return !toForwardSlashes(rel).startsWith('skills/');
  });

  for (const rel of agentFiles) {
    const src = join(starterAgentsDir, rel);
    const dest = join(opts.agentsDir, rel);
    if (toForwardSlashes(rel) === 'mcp_config.json') {
      planMcpRegistry(src, dest, opts, backupRoot, backupState, actions);
    } else {
      planCopy(src, dest, join('agents', rel), opts, backupRoot, backupState, actions);
    }
  }

  if (targets.syncAntigravity) {
    for (const rel of collectFiles(starterGeminiDir)) {
      planCopy(join(starterGeminiDir, rel), join(opts.geminiDir, rel), join('gemini', rel), opts, backupRoot, backupState, actions);
    }
    if (!opts.skipHooks) {
      mergeAntigravityHooks(opts, backupRoot, backupState, actions);
    }
  }

  if (opts.apply) {
    backupSyncTargets(opts, targets, preflight, backupRoot, backupState);
  }

  printSummary(opts, targets, actions, backupRoot, backupState, preflight);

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

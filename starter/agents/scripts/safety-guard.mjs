import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GIT_GLOBAL_VALUE_FLAGS = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env']);
const RM_VALUE_FLAGS = new Set(['-erroraction', '-ea', '-confirm', '-whatif', '-filter', '-include', '-exclude', '-outvariable', '-ov']);
const RM_PATH_FLAGS = new Set(['-path', '-literalpath']);
const SAFE_TEMP_SEGMENTS = new Set(['scratch', 'tmp', 'temp']);
const SQL_DESTRUCTIVE_RE = /\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA)|TRUNCATE\s+(?:TABLE\s+)?(?![-\s])["`[\]A-Za-z_])/i;

// Splits a command line on ;, &&, ||, newline, and single | while preserving quoted sections.
function splitCommandSegments(cmd) {
  const segments = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      current += ch;
      if (quote === '"' && ch === '\\' && i + 1 < cmd.length) {
        current += cmd[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ';' || ch === '\n' || ch === '\r') {
      segments.push(current);
      current = '';
      continue;
    }
    if ((ch === '&' || ch === '|') && cmd[i + 1] === ch) {
      segments.push(current);
      current = '';
      i++;
      continue;
    }
    if (ch === '|') {
      segments.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  segments.push(current);
  return segments;
}

// Removes unquoted inline # comments so words like "# tmp" never whitelist targets.
function stripInlineComment(segment) {
  let quote = null;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (quote) {
      if (quote === '"' && ch === '\\' && i + 1 < segment.length) i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(segment[i - 1]))) {
      return segment.slice(0, i);
    }
  }
  return segment;
}

// Tokenizes a command segment into { value, quoted } entries, splitting unquoted commas for PowerShell lists.
function tokenizeSegment(segment) {
  const tokens = [];
  let current = '';
  let quote = null;
  let hadQuote = false;
  const flush = () => {
    if (current || hadQuote) tokens.push({ value: current, quoted: hadQuote });
    current = '';
    hadQuote = false;
  };
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (quote) {
      if (quote === '"' && ch === '\\' && i + 1 < segment.length) current += segment[++i];
      else if (ch === quote) quote = null;
      else current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      hadQuote = true;
      continue;
    }
    if (/\s/.test(ch) || ch === ',') {
      flush();
      continue;
    }
    current += ch;
  }
  flush();
  return tokens;
}

// Returns the git subcommand index and remaining args for every git invocation in a segment.
function findGitSubcommand(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const cmd = tokens[i].value.replace(/^.*[\\/]/, '').toLowerCase();
    if (cmd !== 'git' && cmd !== 'git.exe') continue;
    let j = i + 1;
    while (j < tokens.length) {
      const tok = tokens[j].value;
      if (GIT_GLOBAL_VALUE_FLAGS.has(tok)) {
        j += 2;
        continue;
      }
      if (tok.startsWith('-')) {
        j++;
        continue;
      }
      return { subcommand: tok.toLowerCase(), args: tokens.slice(j + 1) };
    }
  }
  return null;
}

function hasShortFlag(token, letter) {
  if (!/^-[A-Za-z]+$/.test(token)) return false;
  return token.toLowerCase().includes(letter);
}

function isGitForcePush(args) {
  let afterDoubleDash = false;
  for (const { value } of args) {
    if (afterDoubleDash) {
      if (/^\+.+/.test(value)) return true;
      continue;
    }
    if (value === '--') {
      afterDoubleDash = true;
      continue;
    }
    if (/^--force-with-lease(?:=.*)?$/i.test(value)) continue;
    if (/^--force$/i.test(value) || hasShortFlag(value, 'f')) return true;
    if (/^\+.+/.test(value)) return true;
  }
  return false;
}

// Checks whether a single target path points inside a scratch/tmp/temp directory with no traversal.
function isSafeTempTarget(rawTarget) {
  const target = rawTarget.trim();
  if (!target || target === '~' || target === '/' || target === '\\' || target === '.' || target === '..') {
    return false;
  }
  const segments = target.split(/[\\/]+/).filter(Boolean);
  if (segments.includes('..')) return false;
  return segments.some((seg) => SAFE_TEMP_SEGMENTS.has(seg.toLowerCase()));
}

function isCmdRecursiveDelete(args) {
  let recursive = false;
  const targets = [];
  for (const { value } of args) {
    if (/^\/s(?:$|:)/i.test(value) || hasShortFlag(value, 'r') || /^--recursive$/i.test(value)) {
      recursive = true;
      continue;
    }
    if (/^\/[a-z]/i.test(value) || value.startsWith('-')) continue;
    targets.push(value);
  }
  return recursive && targets.some((target) => !isSafeTempTarget(target));
}

function isUnixOrPsRecursiveDelete(args) {
  let recursive = false;
  let afterDoubleDash = false;
  const targets = [];
  for (let i = 0; i < args.length; i++) {
    const value = args[i].value;
    if (afterDoubleDash) {
      targets.push(value);
      continue;
    }
    if (value === '--') {
      afterDoubleDash = true;
      continue;
    }
    const lower = value.toLowerCase();
    if (lower === '--recursive' || lower === '-recurse' || lower.startsWith('-recurse:') || hasShortFlag(value, 'r')) {
      recursive = true;
      continue;
    }
    if (RM_PATH_FLAGS.has(lower)) {
      if (i + 1 < args.length) targets.push(args[++i].value);
      continue;
    }
    if (lower.startsWith('-path:') || lower.startsWith('-literalpath:')) {
      targets.push(value.slice(value.indexOf(':') + 1));
      continue;
    }
    if (RM_VALUE_FLAGS.has(lower)) {
      if (i + 1 < args.length && !args[i + 1].value.startsWith('-')) i++;
      continue;
    }
    if (value.startsWith('-')) continue;
    targets.push(value);
  }
  return recursive && targets.some((target) => !isSafeTempTarget(target));
}

function checkRecursiveDelete(tokens) {
  for (let i = 0; i < tokens.length; i++) {
    const cmd = tokens[i].value.replace(/^.*[\\/]/, '').toLowerCase();
    if (cmd === 'rd' || cmd === 'rmdir') {
      if (isCmdRecursiveDelete(tokens.slice(i + 1))) return true;
      continue;
    }
    if (cmd === 'rm' || cmd === 'ri' || cmd === 'remove-item' || cmd === 'del' || cmd === 'erase') {
      if (isUnixOrPsRecursiveDelete(tokens.slice(i + 1))) return true;
    }
  }
  return false;
}

function evaluateSegment(rawSegment) {
  const cleaned = stripInlineComment(rawSegment).trim();
  if (!cleaned) return null;

  if (SQL_DESTRUCTIVE_RE.test(cleaned)) return 'sql-destructive-ddl';

  const tokens = tokenizeSegment(cleaned);
  if (!tokens.length) return null;

  const git = findGitSubcommand(tokens);
  if (git) {
    if (git.subcommand === 'push' && isGitForcePush(git.args)) return 'git-force-push';
    if (git.subcommand === 'reset' && git.args.some((t) => /^--hard$/i.test(t.value))) return 'git-reset-hard';
    if (git.subcommand === 'clean' && git.args.some((t) => /^--force$/i.test(t.value) || hasShortFlag(t.value, 'f'))) {
      return 'git-clean-force';
    }
  }

  if (checkRecursiveDelete(tokens)) return 'recursive-delete';
  return null;
}

/**
 * Evaluates a command string and returns the Antigravity PreToolUse decision.
 * Returns {} for safe commands.
 */
export function evaluateCommand(commandLine) {
  if (typeof commandLine !== 'string' || !commandLine.trim()) return {};
  for (const segment of splitCommandSegments(commandLine)) {
    const ruleName = evaluateSegment(segment);
    if (ruleName) {
      return {
        decision: 'force_ask',
        reason: `Destructive command detected (${ruleName}). Confirm before executing.`,
      };
    }
  }
  return {};
}

// Execute stdin -> stdout CLI only when run directly (handles symlink/junction paths).
function isDirectCliRun() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

function runCli() {
  try {
    const raw = readFileSync(0, 'utf8').trim();
    if (!raw) {
      process.stdout.write('{}\n');
      return;
    }
    const payload = JSON.parse(raw);
    const commandLine = payload?.toolCall?.args?.CommandLine;
    const result = evaluateCommand(commandLine);
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch {
    // Fail open on malformed stdin per Antigravity hook contract.
    process.stdout.write('{}\n');
  }
}

if (isDirectCliRun()) {
  runCli();
}

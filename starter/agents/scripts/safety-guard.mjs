import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Destructive command rules for Antigravity PreToolUse hooks.
const DESTRUCTIVE_RULES = [
  {
    name: 'git-force-push',
    test: (cmd) => {
      const m = cmd.match(/\bgit\s+push\b([^;&|\r\n]*)/i);
      if (!m) return false;
      const args = m[1];
      if (/--force-with-lease\b/i.test(args)) return false;
      return /(?:^|\s)(?:--force\b|-f\b)/i.test(args);
    },
  },
  {
    name: 'git-reset-hard',
    test: (cmd) => /\bgit\s+reset\b[^;&|\r\n]*--hard\b/i.test(cmd),
  },
  {
    name: 'git-clean-force',
    test: (cmd) => /\bgit\s+clean\b[^;&|\r\n]*(?:--force\b|\s-[a-z]*f[a-z]*\b)/i.test(cmd),
  },
  {
    name: 'sql-destructive-ddl',
    test: (cmd) => /\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA)|TRUNCATE\s+TABLE)\b/i.test(cmd),
  },
  {
    name: 'recursive-delete',
    test: (cmd) => {
      const unixRm = cmd.match(/\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+([^;&|\r\n]+)|\brm\s+-[a-z]*f[a-z]*r[a-z]*\s+([^;&|\r\n]+)/i);
      if (unixRm) {
        const target = (unixRm[1] ?? unixRm[2] ?? '').trim();
        return !isSafeTempTarget(target);
      }
      const psRemove = cmd.match(/\bRemove-Item\b([^;&|\r\n]*-Recurse[^;&|\r\n]*)/i);
      if (psRemove) {
        return !isSafeTempTarget(psRemove[1]);
      }
      return false;
    },
  },
];

// Allow recursive cleanup without confirmation only for scratch/tmp/temp paths.
function isSafeTempTarget(rawTarget) {
  const cleaned = rawTarget
    .replace(/(?:^|\s)-(?:Path|LiteralPath|Force|Recurse|ErrorAction|Confirm)(?::\S+)?\b/gi, ' ')
    .replace(/\bSilentlyContinue\b/gi, ' ')
    .trim();
  if (!cleaned) return false;
  return /(?:^|[\\/'"\s])(?:scratch|tmp|temp)(?:[\\/'"\s]|$)/i.test(cleaned);
}

/**
 * Evaluates a command string and returns the Antigravity PreToolUse decision.
 * Returns {} for safe commands.
 */
export function evaluateCommand(commandLine) {
  if (typeof commandLine !== 'string' || !commandLine.trim()) return {};
  for (const rule of DESTRUCTIVE_RULES) {
    if (rule.test(commandLine)) {
      return {
        decision: 'force_ask',
        reason: `Destructive command detected (${rule.name}). Confirm before executing.`,
      };
    }
  }
  return {};
}

// Execute stdin -> stdout CLI only when run directly (not imported by tests).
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}

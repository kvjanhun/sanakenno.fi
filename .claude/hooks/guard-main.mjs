/**
 * PreToolUse hook: refuses Bash commands that would push to `main`, merge a pull request
 * (both deploy to production, which only the curator does: AGENTS.md Law 3) or force-push.
 * `--force-with-lease` stays allowed for rebased feature branches.
 *
 * It catches the usual ways to write these commands. It is a safety net against mistakes,
 * not a security boundary: GitHub branch protection is what can enforce the rule.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const PUSH_VALUE_FLAGS = new Set(['-o', '--push-option', '--receive-pack', '--exec']);
const SHELL_PREFIXES = new Set(['then', 'do', 'else', '{', '!', 'time', 'env', 'command', 'exec']);
const PUSHES_MAIN = 'This would push to main, which deploys to production.';

/** Splits a command line into simple commands: lists of words, unquoted, without redirections. */
function parseCommands(source) {
  const line = source.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?\s*\2(?=\n|$)/g, '$3');
  const commands = [[]];
  let word = null;
  let quote = null;
  let isRedirectTarget = false;
  const endWord = () => {
    if (word === null) return;
    if (!isRedirectTarget) commands.at(-1).push(word);
    isRedirectTarget = false;
    word = null;
  };

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (char === quote) quote = null;
      else if (char === '\\' && quote === '"' && i + 1 < line.length) word += line[(i += 1)];
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word ??= '';
    } else if (char === '\\' && i + 1 < line.length) {
      i += 1;
      if (line[i] !== '\n') word = (word ?? '') + line[i];
    } else if (char === '#' && word === null) {
      while (i + 1 < line.length && line[i + 1] !== '\n') i += 1;
    } else if (/[<>]/.test(char) || (char === '&' && line[i + 1] === '>')) {
      if (/^\d+$/.test(word ?? '')) word = null;
      endWord();
      while (/[<>&|]/.test(line[i + 1] ?? '')) i += 1;
      isRedirectTarget = true;
    } else if (/[;&|\n()]/.test(char)) {
      endWord();
      isRedirectTarget = false;
      commands.push([]);
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? '') + char;
    }
  }
  endWord();
  return commands;
}

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

/** Separates global options from the git subcommand and resolves `-C <dir>`. */
function parseGit(words, cwd) {
  let dir = cwd;
  let i = 1;
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '-C') dir = path.resolve(dir, words[i + 1] ?? '.');
    i += ['-C', '-c', '--git-dir', '--work-tree'].includes(words[i]) ? 2 : 1;
  }
  return { dir, name: words[i], args: words.slice(i + 1) };
}

/** The branch a `git switch` or `git checkout` moves to, or null when it only touches files. */
function switchedBranch(name, args) {
  if (args.includes('--')) return null;
  const positional = args.filter((arg) => !arg.startsWith('-'));
  const creates = args.some((arg) => /^-[bBcC]$/.test(arg));
  if (name === 'checkout' && !creates && positional.length !== 1) return null;
  return positional[0] ?? null;
}

function pushViolation(args, getBranch) {
  const refspecs = args
    .filter((arg, i) => !arg.startsWith('-') && !PUSH_VALUE_FLAGS.has(args[i - 1] ?? ''))
    .slice(1);
  const pushesEverything = args.some((arg) => ['--all', '--mirror', '--branches'].includes(arg));
  const targetsMain = refspecs.some((refspec) => {
    const target = refspec.replace(/^\+/, '').split(':').at(-1);
    // HEAD, or a shell expansion this hook cannot resolve, most likely means the current branch.
    if (target === 'HEAD' || target === '@' || /[$`]/.test(target)) return getBranch() === 'main';
    return target === 'main' || target === 'refs/heads/main';
  });
  if (pushesEverything || targetsMain) return PUSHES_MAIN;
  if (refspecs.length === 0 && getBranch() === 'main') return PUSHES_MAIN;

  const forces = args.some((arg) => arg === '--force' || /^-[a-z]*f[a-z]*$/.test(arg));
  if (forces || refspecs.some((refspec) => refspec.startsWith('+'))) {
    return 'This would force-push. After a rebase, use --force-with-lease.';
  }
  return null;
}

function mergesPullRequest(words) {
  const args = words.filter(
    (word, i) => !/^(-R|--repo)(=|$)/.test(word) && !['-R', '--repo'].includes(words[i - 1] ?? ''),
  );
  if (args[1] === 'pr') return args[2] === 'merge';
  return args[1] === 'api' && args.some((arg) => /\/pulls\/[^/]+\/merge$|\/merges$/.test(arg));
}

function findViolation(line, startDir) {
  let cwd = startDir;
  let switchedTo = null;

  for (const allWords of parseCommands(line)) {
    const start = allWords.findIndex((word) => !/^\w+=/.test(word) && !SHELL_PREFIXES.has(word));
    const words = start === -1 ? [] : allWords.slice(start);

    if (words[0] === 'cd' && words[1]) {
      cwd = path.resolve(cwd, words[1]);
      switchedTo = null;
    } else if (/^(ba|z)?sh$/.test(words[0] ?? '')) {
      const script = words[words.findIndex((word) => /^-[a-z]*c$/.test(word)) + 1];
      const violation = script && script !== words[0] ? findViolation(script, cwd) : null;
      if (violation) return violation;
    } else if (words[0] === 'git') {
      const { dir, name, args } = parseGit(words, cwd);
      if (name === 'switch' || name === 'checkout') {
        switchedTo = switchedBranch(name, args) ?? switchedTo;
      } else if (name === 'push') {
        const violation = pushViolation(args, () => switchedTo ?? currentBranch(dir));
        if (violation) return violation;
      }
    } else if (words[0] === 'gh' && mergesPullRequest(words)) {
      return 'This would merge a pull request, which deploys to production.';
    }
  }
  return null;
}

const input = JSON.parse(readFileSync(0, 'utf8'));
const violation = findViolation(
  String(input.tool_input?.command ?? ''),
  input.cwd ?? process.cwd(),
);
if (violation) {
  const nextStep = 'Push a feature branch and open a pull request for the curator to merge.';
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${violation} ${nextStep}`,
      },
    }),
  );
}

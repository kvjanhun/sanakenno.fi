import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const GUARD = path.join(ROOT, '.claude/hooks/guard-main.mjs');

function frontmatter(file: string): string {
  return /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? '';
}

describe('Claude Code harness', () => {
  it('exposes every shared skill to Claude Code through a symlink', () => {
    const shared = fs.readdirSync(path.join(ROOT, '.agents/skills')).sort();
    const claudeDir = path.join(ROOT, '.claude/skills');

    for (const name of shared) {
      const link = path.join(claudeDir, name);
      expect(fs.existsSync(path.join(link, 'SKILL.md')), `${name} must resolve`).toBe(true);
      expect(fs.readlinkSync(link)).toBe(`../../.agents/skills/${name}`);
    }
  });

  it('keeps the auditing subagents read-only and their preloaded skills resolvable', () => {
    for (const name of ['critic', 'scout', 'skeptic']) {
      const meta = frontmatter(path.join(ROOT, `.claude/agents/${name}.md`));
      expect(meta, name).toMatch(new RegExp(`^name: ${name}$`, 'm'));
      expect(meta, name).toMatch(/^tools: Read, Grep, Glob$/m);
    }
    expect(frontmatter(path.join(ROOT, '.claude/agents/critic.md'))).toMatch(/- critic-audit$/m);
  });
});

describe('guard-main hook', () => {
  let onMain: string;
  let onFeature: string;

  function repoOnBranch(branch: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-main-'));
    execFileSync('git', ['init', '-q', '-b', branch, dir]);
    return dir;
  }

  function isDenied(command: string, cwd: string): boolean {
    const output = execFileSync('node', [GUARD], {
      encoding: 'utf8',
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }),
    });
    if (output === '') return false;
    const result = JSON.parse(output) as { hookSpecificOutput: { permissionDecision: string } };
    return result.hookSpecificOutput.permissionDecision === 'deny';
  }

  beforeAll(() => {
    onMain = repoOnBranch('main');
    onFeature = repoOnBranch('spec/99-example');
  });

  afterAll(() => {
    for (const dir of [onMain, onFeature]) fs.rmSync(dir, { recursive: true, force: true });
  });

  it.each([
    'git push origin main',
    'git push origin HEAD:main',
    'git push origin "+spec/99-example:refs/heads/main"',
    'git -C . push origin main',
    'pnpm run check:agent && git push -u origin main',
    'git push --all origin',
    'git switch main && git push',
    'if true; then git push origin main; fi',
    'bash -c "git push origin main"',
    'gh pr merge 5 --squash',
    'gh -R kvjanhun/sanakenno.fi pr merge 5',
    'gh pr -R kvjanhun/sanakenno.fi merge 5',
    'gh api -X PUT repos/kvjanhun/sanakenno.fi/pulls/5/merge',
    'git push -u origin spec/99-example --force',
    'git push -f origin spec/99-example',
    'git push origin +spec/99-example',
  ])('denies `%s` from a feature branch', (command) => {
    expect(isDenied(command, onFeature)).toBe(true);
  });

  it.each([
    'git push',
    'git push origin',
    'git push origin HEAD',
    'git push origin 2>&1 | tail -5',
    'git push origin > push.log',
    'git push -u origin $(git branch --show-current)',
    'git push -u origin "$(git branch --show-current)"',
    'git checkout -- README.md && git push',
  ])('decides `%s` by the checked-out branch', (command) => {
    expect(isDenied(command, onMain)).toBe(true);
    expect(isDenied(command, onFeature)).toBe(false);
  });

  it('reads the branch of the repository that the command targets', () => {
    expect(isDenied(`git -C ${onMain} push`, onFeature)).toBe(true);
    expect(isDenied(`cd ${onFeature} && git push`, onMain)).toBe(false);
  });

  it.each([
    'git push -u origin spec/99-example',
    'git push origin main:spec/99-example',
    'git commit -m "docs: never run; git push origin main"',
    'git fetch origin main',
    'git push --force-with-lease origin spec/99-example',
    'git checkout main -- README.md && git push',
    "cat > body.md <<'EOF'\nDon't run this:\ngit push origin main\nEOF\ngit status",
    "git status # don't git push origin main",
    'gh pr create --draft --base main',
  ])('allows `%s`', (command) => {
    expect(isDenied(command, onFeature)).toBe(false);
  });
});

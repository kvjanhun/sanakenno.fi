import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestHarness, type TestHarness } from '../../packages/server/src/testing.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const exists = (file: string) => fs.existsSync(path.join(ROOT, file));

/** All matches of a pattern: its first capture group, or the whole match without one. */
function findAll(text: string, pattern: RegExp): string[] {
  return [...text.matchAll(pattern)].map((match) => match[1] ?? match[0]);
}

const TRACKED = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: ROOT,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file !== '' && exists(file));

const PROJECT_MAP = read('PROJECT_MAP.md');

/** Names in PROJECT_MAP.md that nothing in this repository can confirm. */
const EXTERNAL_NAMES = ['JavaScript', 'aws-eu-north-1'];

/**
 * Whole words in code, workflows and config. Migrations are left out because they keep the names
 * of dropped tables and columns; the live schema covers those names instead.
 */
const SOURCE_WORDS = new Set(
  TRACKED.filter(
    (file) =>
      /^(packages|scripts|\.github)\/.*\.(tsx?|css|html|json|yml)$|^(package\.json|Dockerfile)$/.test(
        file,
      ) && !/hyphenated-words|baseline-sql|migration/.test(file),
  ).flatMap((file) => findAll(read(file), /[\w$-]+/g)),
);

/** Paths listed in the PROJECT_MAP.md layout tree, resolved from their indentation. */
function layoutPaths(): string[] {
  const tree = findAll(PROJECT_MAP, /```text\nsanakenno\.fi\/\n([\s\S]*?)```/g).join('');
  const parents: string[] = [];
  return tree.split('\n').flatMap((line) => {
    const [, indent, name] = /^( +)([^\s#]+)/.exec(line) ?? [];
    if (!indent || !name) return [];
    const depth = indent.length / 2 - 1;
    parents.length = depth;
    parents[depth] = name.replace(/\/$/, '');
    return [parents.join('/')];
  });
}

describe('PROJECT_MAP.md describes the code that exists', () => {
  const documented = layoutPaths();
  let harness: TestHarness;
  let tables: string[];
  let schemaNames: string[];

  beforeAll(async () => {
    harness = await createTestHarness();
    const metadata = (await harness.db.introspection.getTables()).filter(
      (table) => !table.name.startsWith('sqlite_'),
    );
    const indexes = await sql<{ name: string }>`
      SELECT name FROM sqlite_master WHERE type = 'index'
    `.execute(harness.db);
    tables = metadata.map((table) => table.name);
    schemaNames = [
      ...tables,
      ...metadata.flatMap((table) => table.columns.map((column) => column.name)),
      ...indexes.rows.map((index) => index.name),
    ];
  });

  afterAll(() => harness.destroy());

  it('lists only paths that exist', () => {
    expect(documented.length).toBeGreaterThan(30);
    expect(documented.filter((file) => !exists(file))).toEqual([]);
  });

  it('lists every package, script, feature slice and React component', () => {
    const areas =
      /^(packages\/(?:server|web)\/src\/features\/[^/]+|packages\/[^/]+(?=\/)|scripts\/[^/]+)/;
    const actual = [...new Set(TRACKED.flatMap((file) => areas.exec(file)?.[0] ?? []))];
    expect(actual.length).toBeGreaterThan(15);
    expect(actual.filter((area) => !documented.includes(area))).toEqual([]);

    const words = new Set(findAll(PROJECT_MAP, /\w+/g));
    const components = TRACKED.flatMap((file) =>
      findAll(file, /^packages\/(?:admin\/src|web\/src\/features)\/(?:.*\/)?([A-Z]\w+)\.tsx$/g),
    );
    expect(components.length).toBeGreaterThan(30);
    expect(components.filter((name) => !words.has(name))).toEqual([]);
  });

  it('names only files, components, tables and identifiers that exist', () => {
    const basenames = TRACKED.map((file) => path.basename(file));
    const known = new Set([
      ...basenames,
      ...basenames.map((name) => name.replace(/\.\w+$/, '')),
      ...SOURCE_WORDS,
      ...schemaNames,
      ...EXTERNAL_NAMES,
    ]);

    const files = findAll(PROJECT_MAP, /(?<![\w.-])[\w-]+(?:\.[\w-]+)*\.(?:tsx?|mjs|json|yml)\b/g);
    const components = findAll(PROJECT_MAP, /\b(?:use)?[A-Z][a-z]+(?:[A-Z][a-z]+)+\b/g);
    const literals = findAll(PROJECT_MAP, /`((?:--)?[\w$-]{3,})(?: \d+|\(\)|=\w+)?`/g);
    const unknown = [...files, ...components, ...literals].filter((name) => !known.has(name));
    expect([...new Set(unknown)]).toEqual([]);
  });

  it('documents every API route, and only routes that exist', () => {
    const handlers = harness.app.routes.filter((route) => route.method !== 'ALL');
    const routes = [...new Set(handlers.map((route) => route.path))];
    const patterns = [...new Set(findAll(PROJECT_MAP, /\/api\/[\w/:*-]+/g))];
    const matches = (pattern: string, route: string) =>
      new RegExp(`^${pattern.replace(/\*/g, '.*')}$`).test(route);

    // Admin routes may be documented by wildcard. Every other route needs its own mention.
    const undocumented = routes.filter(
      (route) =>
        !patterns.some(
          (pattern) =>
            (pattern.startsWith('/api/admin/') || !pattern.includes('*')) &&
            matches(pattern, route),
        ),
    );
    expect(undocumented).toEqual([]);
    expect(patterns.filter((p) => !routes.some((route) => matches(p, route)))).toEqual([]);
  });

  it('states the current number of tables and migrations', () => {
    const versions = findAll(
      read('packages/server/src/db/async-migrations.ts'),
      /version: '(\d{4})-/g,
    );
    expect(PROJECT_MAP).toContain(`${tables.length}-table`);
    expect(PROJECT_MAP).toContain(`${versions.at(0)}-${versions.at(-1)} migration runner`);
  });
});

describe('instructions point to things that exist', () => {
  const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
  const instructionFiles = TRACKED.filter((file) =>
    /^(AGENTS|PROJECT_MAP|README)\.md$|^specs\/(TEMPLATE|00-backlog)\.md$|^\.(agents|claude)\/.*\.md$/.test(
      file,
    ),
  );

  it.each(instructionFiles)('%s', (file) => {
    const content = read(file);

    const commands = findAll(content, /pnpm run ([\w:]+)/g);
    expect(commands.filter((name) => !(name in scripts))).toEqual([]);

    const links = findAll(content, /\]\((?!https?:|#)([^)#\s]+)/g);
    expect(links.filter((link) => !exists(path.join(path.dirname(file), link)))).toEqual([]);

    // Backlog rows of shipped specs are history and may name files that are gone.
    if (file === 'specs/00-backlog.md') return;
    const paths = findAll(
      content,
      /`((?:packages|tests|scripts|specs|\.agents|\.claude|\.github)\/[^`\s]*)`/g,
    ).filter((target) => !/[<*…]|NN|\.\.\.|\/dist\//.test(target));
    expect(paths.filter((target) => !exists(target))).toEqual([]);
  });
});

// The docs name files, settings, requirements and texts. This finds the ones that do not exist (any more).
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';
import { boards } from '../ui/src/pucks/boards.ts';
import { ROOT, read } from './helpers.ts';

const FOLDERS = ['.', 'contract', 'design', 'docs', 'docs/planning', 'docs/user', 'firmware', 'library', 'locales', 'web'];
const docs = FOLDERS.flatMap((folder) =>
  readdirSync(new URL(`${folder}/`, ROOT))
    .filter((name) => name.endsWith('.md'))
    .map((name) => posix.join(folder, name)),
);
const all = (text: string, pattern: RegExp) => [...new Set([...text.matchAll(pattern)].map((m) => m[1]))];
/** Those that are missing in the text, so that a failure names them. */
const missingIn = (path: string, words: string[]) => words.filter((w) => !read(path).includes(w));

/** The way GitHub turns a heading into an anchor. */
const anchors = (path: string) =>
  all(read(path), /^#+ (.+)$/gm).map((h) =>
    h
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replaceAll(' ', '-'),
  );

test('every link leads somewhere', () => {
  const broken: string[] = [];
  for (const doc of docs)
    for (const link of all(read(doc), /\]\((?!https?:|mailto:)([^)\s]+)\)/g)) {
      const [path, anchor] = link.split('#');
      const target = path ? posix.join(posix.dirname(doc), path) : doc;
      const there = existsSync(new URL(target, ROOT));
      if (!there || (anchor && !anchors(target).includes(anchor))) broken.push(`${doc}: ${link}`);
    }
  assert.deepEqual(broken, []);
});

test('every requirement has a place in the roadmap, and nobody names one that does not exist', () => {
  const known = all(read('docs/planning/requirements.md'), /^\| ([A-Z]-\d\d) \|/gm);
  const ranges = read('docs/planning/roadmap.md').replace(/([A-Z])-(\d\d) to \1-(\d\d)/g, (_, k, from, to) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${k}-${String(+from + i).padStart(2, '0')}`).join(' '),
  );
  assert.deepEqual(
    known.filter((id) => !ranges.includes(id)),
    [],
    'not in the roadmap',
  );
  const decisions = all(read('docs/planning/decisions.md'), /^## (E-\d\d) /gm);
  const used = docs.flatMap((doc) => all(read(doc), /\b([A-Z]-\d\d)\b/g).filter((id) => !known.includes(id) && !decisions.includes(id)));
  assert.deepEqual(used, [], 'unknown');
});

test('every setting is explained, and works where the guide says it does', () => {
  const settings = (path: string) => all(read(path), /\b(HP_[A-Z_]+)\b/g);
  assert.deepEqual(missingIn('docs/user/installation.md', [...settings('compose.yaml'), ...settings('.env.example')]), []);
  assert.deepEqual(missingIn('compose.yaml', settings('docs/user/installation.md')), []);
  assert.deepEqual(missingIn('docs/planning/architecture.md', settings('web/server/config.ts')), []);
});

test('every way to install takes the same image, port and folder', () => {
  const image = 'ghcr.io/habitpuck/habitpuck';
  for (const path of ['compose.yaml', 'unraid/habitpuck.xml', '.github/workflows/release.yml']) assert.ok(read(path).includes(image), path);
  const [port] = all(read('Dockerfile'), /^EXPOSE (\d+)$/gm);
  const [folder] = all(read('Dockerfile'), /^VOLUME (\S+)$/gm);
  assert.ok(read('compose.yaml').includes(`:${port}"`) && read('compose.yaml').includes(`}:${folder}\n`));
  assert.deepEqual(all(read('unraid/habitpuck.xml'), /Target="([^"]+)"/g), [port, folder]);
});

test('lists in the docs are complete: boards, kinds, modes, tests', () => {
  const { kind, mode } = JSON.parse(read('design/tokens.json'));
  const quoted = (words: string[]) => words.map((w) => `\`${w}\``);
  assert.deepEqual(missingIn('docs/planning/hardware.md', quoted(boards.map((b) => b.id))), []);
  assert.deepEqual(missingIn('docs/planning/taxonomy.md', quoted([...Object.keys(kind), ...mode])), []);
  const tests = readdirSync(new URL('web/tests/', ROOT)).filter((f) => f.endsWith('.test.ts'));
  assert.deepEqual(missingIn('docs/planning/testing.md', tests), []);
});

test('texts and commands that the docs quote exist', () => {
  const keys = Object.keys(JSON.parse(read('locales/en.json')));
  const quoted = docs.flatMap((doc) => all(read(doc), /`((?:web|puck|library)\.[a-z]+\.[\w.]+)`/g));
  assert.deepEqual(
    quoted.filter((k) => !keys.includes(k)),
    [],
  );
  const scripts = docs.flatMap((doc) => all(read(doc), /\b(scripts\/[\w-]+\.(?:sh|mjs))\b/g));
  assert.deepEqual(
    scripts.filter((s) => !existsSync(new URL(s, ROOT))),
    [],
  );
});

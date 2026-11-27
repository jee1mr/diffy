import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseDiff, hunkRows, splitRows } from '../src/diff.js';
import { getReview } from '../server.mjs';
import { demo } from '../src/demo.js';

test('demo parses all files with correct old/new anchors and split alignment', () => {
  const files = parseDiff(demo.patch);
  assert.equal(files.length, 6);
  const api = files[0];
  assert.equal(api.path, 'src/lib/api.ts');
  const rows = api.hunks.flatMap(hunkRows);
  assert.equal(rows.find(r => r.text.includes('ApiError') && r.type === '+').new, 2);
  assert.equal(rows.find(r => r.text.includes('Something went wrong')).old, 15);
  const pairs = splitRows(rows);
  assert.equal(pairs.filter(p => p.left?.old).length, rows.filter(r => r.old !== null).length);
  assert.equal(pairs.filter(p => p.right?.new).length, rows.filter(r => r.new !== null).length);
});

test('empty, binary, rename-only, deleted and spaced filenames', () => {
  assert.deepEqual(parseDiff(''), []);
  assert.throws(() => parseDiff('not a patch'));
  const binary = parseDiff('diff --git a/image.png b/image.png\nBinary files a/image.png and b/image.png differ\n');
  assert.equal(binary[0].binary, true);
  const renamed = parseDiff('diff --git a/old.txt b/new.txt\nsimilarity index 100%\nrename from old.txt\nrename to new.txt\n');
  assert.equal(renamed[0].path, 'new.txt');
  assert.equal(renamed[0].status, 'renamed');
  const deleted = parseDiff('diff --git a/a file.txt b/a file.txt\ndeleted file mode 100644\n--- a/a file.txt\n+++ /dev/null\n@@ -1 +0,0 @@\n-before\n');
  assert.equal(deleted[0].path, 'a file.txt');
  assert.equal(deleted[0].status, 'deleted');
});

test('real Git comparisons preserve staged, unstaged, untracked, and branch changes', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'local-review-test-'));
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git('init', '-b', 'main'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'Review Test');
    await writeFile(join(repo, 'app.txt'), 'one\ntwo\n'); git('add', '.'); git('commit', '-m', 'initial');
    git('checkout', '-b', 'feature');
    await writeFile(join(repo, 'app.txt'), 'one\ncommitted\n'); git('add', '.'); git('commit', '-m', 'feature');
    await writeFile(join(repo, 'app.txt'), 'one\nstaged\n'); git('add', '.');
    await writeFile(join(repo, 'app.txt'), 'one\nunstaged\n');
    await writeFile(join(repo, 'new file.txt'), 'untracked\n');
    const working = await getReview({ repo, mode: 'working' });
    assert.match(working.patch, /\+unstaged/); assert.match(working.patch, /\+untracked/);
    assert.equal(parseDiff(working.patch).length, 2);
    const staged = await getReview({ repo, mode: 'staged' }); assert.match(staged.patch, /\+staged/); assert.doesNotMatch(staged.patch, /untracked/);
    const unstaged = await getReview({ repo, mode: 'unstaged' }); assert.match(unstaged.patch, /-staged/); assert.match(unstaged.patch, /\+unstaged/);
    const branch = await getReview({ repo, mode: 'branch', base: 'main' }); assert.match(branch.patch, /\+committed/); assert.doesNotMatch(branch.patch, /unstaged/);
    assert.notEqual(staged.snapshot, working.snapshot);
    await assert.rejects(getReview({ repo, mode: 'branch', base: '--help' }));
    assert.equal(git('status', '--porcelain').trim(), 'MM app.txt\n?? "new file.txt"');
  } finally { await rm(repo, { recursive: true, force: true }); }
});

test('repository without a first commit renders each working file once', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'local-review-unborn-'));
  try {
    execFileSync('git', ['init', '-b', 'main'], { cwd: repo, stdio: 'ignore' });
    await writeFile(join(repo, 'first.txt'), 'staged\n');
    execFileSync('git', ['add', '.'], { cwd: repo });
    await writeFile(join(repo, 'first.txt'), 'working\n');
    const data = await getReview({ repo });
    const files = parseDiff(data.patch);
    assert.equal(files.length, 1);
    assert.equal(files[0].status, 'added');
    assert.match(data.patch, /\+working/);
    assert.doesNotMatch(data.patch, /\+staged/);
  } finally { await rm(repo, { recursive: true, force: true }); }
});

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, lstat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createTwoFilesPatch } from 'diff';
const exec = promisify(execFile);
const MAX = 8 * 1024 * 1024;
async function git(cwd, args) {
  const { stdout } = await exec('git', ['-c', 'core.quotepath=false', ...args], { cwd, maxBuffer: MAX, timeout: 20000, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' } });
  return stdout;
}
export async function getReview({ repo, mode = 'working', base = 'main' }) {
  if (typeof repo !== 'string' || !repo.trim()) throw new Error('Enter the absolute path to a Git repository.');
  if (!['working', 'staged', 'unstaged', 'branch'].includes(mode)) throw new Error('Unknown comparison.');
  const cwd = (await git(await realpath(repo.trim()), ['rev-parse', '--show-toplevel'])).trim();
  const branch = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => 'Unborn branch')).trim();
  const branches = (await git(cwd, ['for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes'])).trim().split('\n').filter(Boolean);
  const head = (await git(cwd, ['rev-parse', '--verify', 'HEAD']).catch(() => '')).trim();
  let comparison = [];
  if (mode === 'working') comparison = [head || (await git(cwd, ['hash-object', '-t', 'tree', '/dev/null'])).trim()];
  if (mode === 'staged') comparison = ['--cached'];
  if (mode === 'branch') {
    if (typeof base !== 'string' || !base || base.startsWith('-') || base.length > 300) throw new Error('Select a valid base branch.');
    const baseHash = (await git(cwd, ['rev-parse', '--verify', '--end-of-options', `${base}^{commit}`])).trim();
    comparison = [`${baseHash}...${head}`];
  }
  const args = ['diff', '--no-ext-diff', '--no-textconv', '--find-renames', '--src-prefix=a/', '--dst-prefix=b/', '--unified=3', ...comparison, '--'];
  let patch = await git(cwd, args);
  const skipped = [];
  if (mode === 'working' || mode === 'unstaged') {
    const untracked = (await git(cwd, ['ls-files', '--others', '--exclude-standard', '-z'])).split('\0').filter(Boolean);
    if (untracked.length > 500) throw new Error('More than 500 untracked files. Add generated files to .gitignore, then refresh.');
    for (const file of untracked) {
      const full = path.join(cwd, file);
      const stat = await lstat(full);
      if (!stat.isFile() || stat.size > 512 * 1024) { skipped.push(file); continue; }
      const content = await readFile(full);
      if (content.includes(0)) {
        patch += `diff --git a/${file} b/${file}\nnew file mode 100644\nBinary files /dev/null and b/${file} differ\n`;
      } else {
        patch += `diff --git a/${file} b/${file}\nnew file mode 100644\n` + createTwoFilesPatch('/dev/null', `b/${file}`, '', content.toString('utf8'));
      }
      if (Buffer.byteLength(patch) > MAX) throw new Error('This diff exceeds 8 MB. Select staged changes or a smaller comparison.');
    }
  }
  return { repo: cwd, name: path.basename(cwd), branch, branches, mode, base, patch, skipped,
    snapshot: createHash('sha256').update(cwd + mode + base + patch).digest('hex') };
}
export function reviewApi() {
  const middleware = (req, res, next) => {
    if (req.url !== '/api/review') return next();
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
    if (req.method !== 'POST') return send(405, { error: 'Use POST.' });
    if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return send(403, { error: 'Cross-origin requests are not allowed.' });
    if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON required.' });
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 16384) req.destroy(); });
    req.on('end', async () => {
      try { send(200, await getReview(JSON.parse(body))); }
      catch (error) { send(400, { error: error.message.includes('Command failed') ? 'Unable to read this Git repository or base branch. Check the path and branch, then try again.' : error.message }); }
    });
  };
  return { name: 'local-review-api', configureServer(server) { server.middlewares.use(middleware); }, configurePreviewServer(server) { server.middlewares.use(middleware); } };
}

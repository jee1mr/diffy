import { parsePatch } from 'diff';
const clean = value => (value || '').replace(/^"|"$/g, '').replace(/^[ab]\//, '');
export function parseDiff(patch) {
  if (!patch.trim()) return [];
  const sections = patch.includes('diff --git ') ? patch.split(/(?=^diff --git )/m).filter(s => s.startsWith('diff --git ')) : [patch];
  const files = [];
  for (const section of sections) {
    const binary = /^(Binary files |GIT binary patch)/m.test(section);
    const parsed = binary ? [] : parsePatch(section);
    if (!parsed.some(entry => entry.newFileName || entry.oldFileName)) {
      const header = section.match(/^diff --git (?:"?a\/)(.*?) b\/(.*?)"?$/m);
      const renamed = section.match(/^rename to (.+)$/m);
      if (header) files.push({ path: clean(renamed?.[1] || header[2]), oldPath: clean(header[1]), hunks: [], added: 0, removed: 0, binary, status: renamed ? 'renamed' : /new file mode/.test(section) ? 'added' : /deleted file mode/.test(section) ? 'deleted' : 'modified' });
      continue;
    }
    for (const entry of parsed) {
      const name = clean(entry.newFileName === '/dev/null' ? entry.oldFileName : entry.newFileName);
      if (!name) continue;
      const added = entry.hunks.reduce((n, h) => n + h.lines.filter(l => l.startsWith('+')).length, 0);
      const removed = entry.hunks.reduce((n, h) => n + h.lines.filter(l => l.startsWith('-')).length, 0);
      files.push({ path: name, oldPath: clean(entry.oldFileName), hunks: entry.hunks, added, removed, binary, status: entry.oldFileName === '/dev/null' || /new file mode/.test(section) ? 'added' : entry.newFileName === '/dev/null' ? 'deleted' : /^rename to /m.test(section) ? 'renamed' : 'modified' });
    }
  }
  if (!files.length) throw new Error('No file changes found. Paste a unified diff, such as the output of git diff.');
  if (files.reduce((n, f) => n + f.hunks.reduce((s, h) => s + h.lines.length, 0), 0) > 30000) throw new Error('This patch is too large to display. Import a smaller diff (under 30,000 lines).');
  return files;
}
export function hunkRows(hunk) {
  let old = hunk.oldStart, newer = hunk.newStart;
  return hunk.lines.filter(l => !l.startsWith('\\')).map(line => {
    const type = line[0];
    return { type, text: line.slice(1), old: type === '+' ? null : old++, new: type === '-' ? null : newer++ };
  });
}
export function splitRows(rows) {
  const output = [];
  for (let i = 0; i < rows.length;) {
    if (rows[i].type === ' ') { output.push({ left: rows[i], right: rows[i] }); i++; continue; }
    const left = [], right = [];
    while (i < rows.length && rows[i].type !== ' ') { (rows[i].type === '-' ? left : right).push(rows[i++]); }
    for (let j = 0; j < Math.max(left.length, right.length); j++) output.push({ left: left[j], right: right[j] });
  }
  return output;
}

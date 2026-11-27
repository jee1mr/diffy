import '@primer/css/dist/primer.css';
import svg0 from '@primer/octicons/build/svg/check-16.svg?raw';
import svg1 from '@primer/octicons/build/svg/check-circle-16.svg?raw';
import svg2 from '@primer/octicons/build/svg/check-circle-fill-16.svg?raw';
import svg3 from '@primer/octicons/build/svg/chevron-down-16.svg?raw';
import svg4 from '@primer/octicons/build/svg/chevron-right-16.svg?raw';
import svg5 from '@primer/octicons/build/svg/columns-16.svg?raw';
import svg6 from '@primer/octicons/build/svg/comment-16.svg?raw';
import svg7 from '@primer/octicons/build/svg/comment-discussion-16.svg?raw';
import svg8 from '@primer/octicons/build/svg/diff-16.svg?raw';
import svg9 from '@primer/octicons/build/svg/download-16.svg?raw';
import svg10 from '@primer/octicons/build/svg/file-16.svg?raw';
import svg11 from '@primer/octicons/build/svg/file-directory-fill-16.svg?raw';
import svg12 from '@primer/octicons/build/svg/gear-16.svg?raw';
import svg13 from '@primer/octicons/build/svg/git-branch-16.svg?raw';
import svg14 from '@primer/octicons/build/svg/git-compare-16.svg?raw';
import svg15 from '@primer/octicons/build/svg/git-pull-request-16.svg?raw';
import svg16 from '@primer/octicons/build/svg/git-pull-request-draft-16.svg?raw';
import svg17 from '@primer/octicons/build/svg/lock-16.svg?raw';
import svg18 from '@primer/octicons/build/svg/repo-16.svg?raw';
import svg19 from '@primer/octicons/build/svg/rows-16.svg?raw';
import svg20 from '@primer/octicons/build/svg/search-16.svg?raw';
import svg21 from '@primer/octicons/build/svg/shield-lock-16.svg?raw';
import svg22 from '@primer/octicons/build/svg/sidebar-collapse-16.svg?raw';
import svg23 from '@primer/octicons/build/svg/sync-16.svg?raw';
import svg24 from '@primer/octicons/build/svg/trash-16.svg?raw';
import svg25 from '@primer/octicons/build/svg/triangle-down-16.svg?raw';
import svg26 from '@primer/octicons/build/svg/unfold-16.svg?raw';
import svg27 from '@primer/octicons/build/svg/upload-16.svg?raw';
import svg28 from '@primer/octicons/build/svg/x-16.svg?raw';
const icons = {'check': svg0, 'check-circle': svg1, 'check-circle-fill': svg2, 'chevron-down': svg3, 'chevron-right': svg4, 'columns': svg5, 'comment': svg6, 'comment-discussion': svg7, 'diff': svg8, 'download': svg9, 'file': svg10, 'file-directory-fill': svg11, 'gear': svg12, 'git-branch': svg13, 'git-compare': svg14, 'git-pull-request': svg15, 'git-pull-request-draft': svg16, 'lock': svg17, 'repo': svg18, 'rows': svg19, 'search': svg20, 'shield-lock': svg21, 'sidebar-collapse': svg22, 'sync': svg23, 'trash': svg24, 'triangle-down': svg25, 'unfold': svg26, 'upload': svg27, 'x': svg28};

import { diffWordsWithSpace } from 'diff';
import { parseDiff, hunkRows, splitRows } from './diff.js';
import { demo } from './demo.js';
import './style.css';

const $ = (q, root = document) => root.querySelector(q);
const isStatic = import.meta.env.MODE === 'pages';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, size = 16) => (icons[name] || '').replace('<svg ', `<svg class="octicon octicon-${name}" aria-hidden="true" `).replace(/width="[^"]*"/, `width="${size}"`).replace(/height="[^"]*"/, `height="${size}"`);
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast('Browser storage is full. Export your review to keep it.'); } };
let source = read('local-review-source', demo);
let files;
try { files = parseDiff(source.patch); } catch { source = demo; files = parseDiff(demo.patch); }
let saved = read(`review:${source.snapshot}`, { comments: [], viewed: [], summary: '', decision: 'comment' });
let view = read('local-review-view', 'split');
let filter = '', tab = 'files', collapsed = new Set(saved.viewed), onlyUnviewed = false, hideWhitespace = false, wrap = true;
let activeFile = files[0]?.path, editor = null, draft = '', replyTo = null, busy = false;
let toastTimer, previousFocus;
const app = $('#app');
const persist = () => write(`review:${source.snapshot}`, saved);
const commentCount = () => saved.comments.filter(c => !c.resolved).length;
const fileComments = path => saved.comments.filter(c => c.path === path);
function toast(message) { $('#toast').textContent = message; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3500); }
function btn(label, action, glyph = '', cls = '', extra = '') { return `<button type="button" class="btn ${cls}" data-action="${action}" ${extra}>${glyph ? icon(glyph) : ''}${label}</button>`; }
function stats(file) { return `<span class="diff-stats"><span class="addition">+${file.added}</span><span class="deletion">−${file.removed}</span></span>`; }
function render() {
  const additions = files.reduce((n, f) => n + f.added, 0), deletions = files.reduce((n, f) => n + f.removed, 0);
  app.innerHTML = `
    <header class="global-header"><div class="brand-mark">${icon('git-pull-request', 22)}</div><button class="brand" data-action="files">Diffy</button><span class="header-divider"></span><span class="header-description">A second look, before the pull request.</span><div class="header-right"><span class="local-status">${icon('lock', 14)} Local only</span>${btn('Open repository', 'open', 'repo') }<button class="avatar" title="Your local review">Y</button></div></header>
    <main class="page"><section class="review-heading"><div class="breadcrumb">${icon('repo', 17)}<span>${source.demo ? 'example' : source.imported ? 'imported' : 'local'}</span><span class="slash">/</span><strong>${esc(source.name)}</strong><span class="Label">${source.demo ? 'Demo repository' : source.imported ? 'Imported patch' : 'Local repository'}</span></div>
    <div class="title-row"><h1>Review your changes</h1><div class="title-actions">${btn('Import diff', 'import', 'upload')}${btn('Review changes <span class="button-count">' + commentCount() + '</span>', 'review', '', 'btn-primary')}</div></div>
    <div class="comparison"><span class="draft-badge">${icon('git-pull-request-draft')} Draft review</span><span class="comparison-description">${source.demo ? 'Previewing example changes in' : 'Reviewing'} </span><button class="branch-pill" data-action="compare" title="Change comparison">${icon('git-branch', 14)} ${esc(source.mode === 'branch' ? source.base : 'HEAD')}${icon('triangle-down', 12)}</button><span class="branch-arrow">←</span><span class="branch-pill branch-target">${icon('git-branch', 14)} ${esc(source.mode === 'branch' ? source.branch : modeLabel(source.mode))}</span><span class="muted comparison-note">${source.demo ? 'Try it out, or open your own repository.' : source.imported ? 'Comments stay in this browser.' : 'No pull request needed.'}</span></div>
    </section>
    <nav class="review-tabs" aria-label="Review sections"><button data-action="files" class="review-tab ${tab === 'files' ? 'selected' : ''}">${icon('diff')} Files changed <span class="Counter">${files.length}</span></button><button data-action="comments" class="review-tab ${tab === 'comments' ? 'selected' : ''}">${icon('comment-discussion')} Comments <span class="Counter">${saved.comments.length}</span></button><div class="tab-meta"><span class="muted">${saved.viewed.filter(p => files.some(f => f.path === p)).length} / ${files.length} files viewed</span><div class="review-progress"><i style="width:${files.length ? saved.viewed.filter(p => files.some(f => f.path === p)).length / files.length * 100 : 0}%"></i></div><span class="diff-stats"><span class="addition">+${additions}</span><span class="deletion">−${deletions}</span></span></div></nav>
    ${source.skipped?.length ? `<div class="flash flash-warn">${source.skipped.length} untracked large files or symlinks omitted: ${source.skipped.map(esc).join(', ')}</div>` : ''}
    <div class="review-toolbar"><div class="toolbar-left">${btn('', 'toggle-sidebar', 'sidebar-collapse', 'icon-button', 'aria-label="Toggle file tree"')}<span class="toolbar-label">${tab === 'files' ? 'Changes' : 'Review comments'}</span><select id="mode-select" class="form-select" aria-label="Comparison type" ${source.demo || source.imported ? 'disabled' : ''}><option value="working" ${source.mode === 'working' ? 'selected' : ''}>All local changes</option><option value="staged" ${source.mode === 'staged' ? 'selected' : ''}>Staged changes</option><option value="unstaged" ${source.mode === 'unstaged' ? 'selected' : ''}>Unstaged changes</option><option value="branch" ${source.mode === 'branch' ? 'selected' : ''}>Branch changes</option></select>${btn('', 'refresh', 'sync', 'icon-button', `aria-label="Refresh changes" ${busy || source.imported ? 'disabled' : ''}`)}</div><div class="toolbar-right"><label class="hide-viewed"><input type="checkbox" id="hide-viewed" ${onlyUnviewed ? 'checked' : ''}> Hide viewed</label><div class="segmented" aria-label="Diff layout"><button class="${view === 'unified' ? 'active' : ''}" data-action="unified" aria-pressed="${view === 'unified'}">${icon('rows')} Unified</button><button class="${view === 'split' ? 'active' : ''}" data-action="split" aria-pressed="${view === 'split'}">${icon('columns')} Split</button></div>${btn('', 'settings', 'gear', 'icon-button', 'aria-label="Diff settings"')}</div></div>
    <div class="workspace ${read('local-review-sidebar', true) ? '' : 'sidebar-hidden'}"><aside class="file-sidebar"><div class="file-filter">${icon('search')}<input id="file-filter" placeholder="Filter files…" aria-label="Filter files" value="${esc(filter)}"><kbd>/</kbd></div><div class="tree-heading"><span>Files changed</span><span class="muted">${files.length}</span></div><div id="file-tree">${renderTree()}</div><div class="sidebar-help">${icon('comment', 18)}<p>Hover over a line and click <strong>+</strong> to leave a comment.</p><span>Your review is saved in this browser.</span></div></aside><section id="diff-content" class="diff-content" aria-label="${tab === 'files' ? 'File changes' : 'Comments'}">${renderContent()}</section></div>
    <footer><span>${icon('shield-lock', 14)} Your code stays on your machine.</span><span>Review locally. Push confidently.</span><button data-action="shortcuts">Keyboard shortcuts <kbd>?</kbd></button></footer></main>`;
  $('#file-filter')?.addEventListener('input', e => { filter = e.target.value; $('#file-tree').innerHTML = renderTree(); $('#diff-content').innerHTML = renderContent(); });
  $('#mode-select').addEventListener('change', e => loadRepo({ repo: source.repo, mode: e.target.value, base: source.base }));
  $('#hide-viewed').addEventListener('change', e => { onlyUnviewed = e.target.checked; $('#diff-content').innerHTML = renderContent(); });
}
function modeLabel(mode) { return ({ working: 'working tree', staged: 'staged changes', unstaged: 'unstaged changes', branch: 'branch' })[mode] || mode; }
function renderTree() {
  const visible = files.filter(f => f.path.toLowerCase().includes(filter.toLowerCase()));
  let current = '';
  return visible.map(file => {
    const parts = file.path.split('/'), name = parts.pop(), dir = parts.join('/');
    let folder = '';
    if (dir && dir !== current) folder = `<div class="tree-folder">${icon('chevron-down', 12)}${icon('file-directory-fill')}<span>${esc(dir)}</span></div>`;
    current = dir;
    return folder + `<button class="tree-file ${activeFile === file.path ? 'active' : ''} ${dir ? 'nested' : ''}" data-action="jump" data-path="${esc(file.path)}" title="${esc(file.path)}">${icon(saved.viewed.includes(file.path) ? 'check-circle-fill' : 'file', 16)}<span class="tree-filename">${esc(name)}</span>${fileComments(file.path).length ? `<span class="tree-comment">${icon('comment', 12)}${fileComments(file.path).length}</span>` : ''}<span class="file-status ${file.status}">${({ added: 'A', deleted: 'D', modified: 'M', renamed: 'R' })[file.status]}</span></button>`;
  }).join('') || '<p class="muted p-3">No matching files.</p>';
}
function renderContent() {
  if (busy) return '<div class="loading-state" aria-busy="true"><div></div><div></div><div></div><p>Reading repository changes…</p></div>';
  if (tab === 'comments') return renderComments();
  const visible = files.filter(f => f.path.toLowerCase().includes(filter.toLowerCase()) && (!onlyUnviewed || !saved.viewed.includes(f.path)));
  if (!visible.length) return `<div class="empty-state">${icon(files.length ? 'check-circle' : 'git-compare', 40)}<h2>${filter ? 'No files match your filter' : files.length ? 'You’re all caught up' : 'No changes to review'}</h2><p>${filter ? 'Try another filename or clear the filter.' : files.length ? 'All files have been marked as viewed.' : 'Make a change in your repository, then refresh. You can also choose a different comparison.'}</p>${btn(filter ? 'Clear filter' : files.length ? 'Show all files' : 'Refresh changes', filter ? 'clear-filter' : files.length ? 'show-all' : 'refresh')}</div>`;
  return visible.map(file => renderFile(file)).join('');
}
function renderFile(file) {
  const index = files.indexOf(file), viewed = saved.viewed.includes(file.path), closed = collapsed.has(file.path);
  return `<article class="file-box Box ${viewed ? 'is-viewed' : ''}" id="file-${index}"><header class="file-header Box-header"><button class="collapse-button" data-action="collapse" data-path="${esc(file.path)}" aria-label="${closed ? 'Expand' : 'Collapse'} ${esc(file.path)}" aria-expanded="${!closed}">${icon(closed ? 'chevron-right' : 'chevron-down')}</button>${icon('file')}<button class="file-path" data-action="copy-path" data-path="${esc(file.path)}" title="Copy file path">${esc(file.path)}</button>${file.status !== 'modified' ? `<span class="Label file-label">${file.status}</span>` : ''}${stats(file)}<label class="viewed-control"><input type="checkbox" data-viewed="${esc(file.path)}" ${viewed ? 'checked' : ''}> Viewed</label></header>${closed ? '' : `<div class="diff-scroll ${wrap ? 'wrap-lines' : ''}"><table class="diff-table ${view}" aria-label="Diff for ${esc(file.path)}"><colgroup>${view === 'split' ? '<col class="number-col"><col><col class="number-col"><col>' : '<col class="number-col"><col class="number-col"><col>'}</colgroup><tbody>${file.binary ? '<tr><td colspan="4" class="nontext">Binary file changed. A text diff is unavailable.</td></tr>' : file.hunks.length ? file.hunks.map((h, hi) => renderHunk(file, h, hi)).join('') : '<tr><td colspan="4" class="nontext">File renamed or permissions changed. No text changes.</td></tr>'}</tbody></table></div>`}</article>`;
}
function renderHunk(file, hunk, hi) {
  let rows = hunkRows(hunk);
  if (hideWhitespace) {
    const aligned = splitRows(rows);
    rows = aligned.flatMap(({ left, right }) => {
      if (left?.type === '-' && right?.type === '+' && left.text.replace(/\s/g, '') === right.text.replace(/\s/g, '')) return [{ ...right, type: ' ', old: left.old }];
      return left?.type === ' ' ? [left] : [left, right].filter(Boolean);
    });
  }
  const header = `<tr class="hunk-header"><td colspan="${view === 'split' ? 4 : 3}"><span>${icon('diff', 14)}</span>@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@${hi === 0 ? `<span class="hunk-label">${view === 'split' ? 'Original → Modified' : 'Unified diff'}</span>` : ''}</td></tr>`;
  if (view === 'unified') return header + rows.map(row => `<tr class="code-row ${row.type === '+' ? 'added-line' : row.type === '-' ? 'deleted-line' : ''}">${numberCell(file, row, 'old', row.type !== '-')}${numberCell(file, row, 'new', row.type === '-') }<td class="code"><span class="line-sign">${row.type === ' ' ? ' ' : row.type}</span>${highlight(row.text)}</td></tr>${threadRows(file, row)}`).join('');
  return header + splitRows(rows).map(({ left, right }) => {
    let leftText, rightText;
    if (left?.type === '-' && right?.type === '+' && left.text.length < 1500 && right.text.length < 1500) {
      const words = diffWordsWithSpace(left.text, right.text);
      leftText = words.filter(w => !w.added).map(w => w.removed ? `<mark>${esc(w.value)}</mark>` : highlight(w.value)).join('');
      rightText = words.filter(w => !w.removed).map(w => w.added ? `<mark>${esc(w.value)}</mark>` : highlight(w.value)).join('');
    }
    return `<tr class="code-row">${splitCell(file, left, 'old', leftText)}${splitCell(file, right, 'new', rightText)}</tr>${left ? threadRows(file, left, 'old') : ''}${right ? threadRows(file, right, 'new') : ''}`;
  }).join('');
}
function highlight(text) {
  // Escape before emitting markup; repository content is never executable HTML.
  const tokens = text.split(/((?:"[^"\n]*"|'[^'\n]*'|`[^`\n]*`)|\/\/.*$|\b(?:import|from|export|const|let|return|if|throw|new|async|await|interface|extends|class|public|readonly|constructor|super|get|true|false|null|undefined)\b|\b\d[\d_]*\b)/g);
  return tokens.map(t => /^\/\//.test(t) ? `<span class="syntax-comment">${esc(t)}</span>` : /^["'`]/.test(t) ? `<span class="syntax-string">${esc(t)}</span>` : /^(import|from|export|const|let|return|if|throw|new|async|await|interface|extends|class|public|readonly|constructor|super|get|true|false|null|undefined)$/.test(t) ? `<span class="syntax-keyword">${esc(t)}</span>` : /^\d/.test(t) ? `<span class="syntax-number">${esc(t)}</span>` : esc(t)).join('');
}
function numberCell(file, row, side, noButton = false) {
  const n = row[side];
  return `<td class="line-number ${row.type === '+' ? 'added-line' : row.type === '-' ? 'deleted-line' : ''}">${n ?? ''}${n !== null && !noButton ? `<button class="add-comment" aria-label="Comment on ${esc(file.path)} ${side} line ${n}" data-action="add-comment" data-path="${esc(file.path)}" data-side="${side}" data-line="${n}">+</button>` : ''}</td>`;
}
function splitCell(file, row, side, html) {
  if (!row) return '<td class="line-number empty-line"></td><td class="code empty-line"></td>';
  return numberCell(file, row, side) + `<td class="code ${row.type === '+' ? 'added-line' : row.type === '-' ? 'deleted-line' : ''}"><span class="line-sign">${row.type}</span>${html ?? highlight(row.text)}</td>`;
}
function threadRows(file, row, side) {
  const anchors = side ? [{ side, line: row[side] }] : row.type === ' ' ? [{ side: 'old', line: row.old }, { side: 'new', line: row.new }] : [{ side: row.type === '-' ? 'old' : 'new', line: row.type === '-' ? row.old : row.new }];
  return anchors.map(anchor => {
    const comments = fileComments(file.path).filter(c => c.side === anchor.side && c.line === anchor.line);
    const isEditor = editor?.path === file.path && editor.side === anchor.side && editor.line === anchor.line;
    if (!comments.length && !isEditor) return '';
    const content = `<td class="thread-cell" colspan="${view === 'split' ? 2 : 3}"><div class="thread-container">${comments.map(commentCard).join('')}${isEditor ? editorHtml() : ''}</div></td>`;
    const spacer = '<td class="thread-spacer" colspan="2" aria-hidden="true"></td>';
    return `<tr class="thread-row">${view === 'split' ? (anchor.side === 'new' ? spacer + content : content + spacer) : content}</tr>`;
  }).join('');
}
function editorHtml() { return `<form id="comment-form" class="comment-editor Box"><div class="editor-header"><span class="avatar small">Y</span><strong>You</strong><span class="muted">Leave a review comment</span><span class="Label">Pending</span></div><div class="editor-tabs"><strong>Write</strong><span class="muted">Plain text supported</span></div><textarea class="form-control" id="comment-body" aria-label="Comment" placeholder="Leave a comment on this line…" required>${esc(draft)}</textarea><div class="editor-footer"><span class="muted">${icon('lock', 12)} Only saved locally</span>${btn('Cancel', 'cancel-comment') }<button class="btn btn-primary" type="submit">Add review comment</button></div></form>`; }
function commentCard(comment) {
  return `<div class="comment-card Box ${comment.resolved ? 'resolved' : ''}" data-comment-id="${comment.id}"><div class="comment-header"><span class="avatar small">Y</span><strong>You</strong><span class="muted">${new Date(comment.created).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span class="Label">${comment.resolved ? 'Resolved' : 'Pending'}</span><button class="comment-delete" data-action="delete-comment" data-id="${comment.id}" aria-label="Delete comment">${icon('trash', 14)}</button></div><div class="comment-body">${esc(comment.body)}</div>${(comment.replies || []).map(reply => `<div class="reply"><span class="avatar small">Y</span><div><strong>You</strong><p>${esc(reply.body)}</p></div></div>`).join('')}<div class="comment-actions">${btn(comment.resolved ? 'Reopen conversation' : 'Resolve conversation', 'resolve', comment.resolved ? 'unfold' : 'check', 'btn-sm', `data-id="${comment.id}"`)}${btn('Reply', 'reply', '', 'btn-sm', `data-id="${comment.id}"`)}</div>${replyTo === comment.id ? `<form class="reply-form" data-id="${comment.id}"><textarea class="form-control" aria-label="Reply" placeholder="Write a reply…" required></textarea><button class="btn btn-primary btn-sm" type="submit">Add reply</button></form>` : ''}</div>`;
}
function renderComments() {
  if (!saved.comments.length) return `<div class="empty-state">${icon('comment-discussion', 40)}<h2>A fresh pair of eyes</h2><p>Your line comments will appear here. Open a file and click the + beside a line to start your review.</p>${btn('Browse changes', 'files')}</div>`;
  return `<div class="comments-summary"><h2>${commentCount()} open conversation${commentCount() === 1 ? '' : 's'}</h2><span class="muted">${saved.comments.filter(c => c.resolved).length} resolved</span></div>` + saved.comments.filter(c => c.path.toLowerCase().includes(filter.toLowerCase())).map(c => `<div class="comment-location"><button data-action="jump" data-path="${esc(c.path)}">${icon('file')} ${esc(c.path)} <span class="muted">${c.side === 'old' ? 'Original' : 'Modified'} line ${c.line}</span></button></div>${commentCard(c)}`).join('');
}
function dialog(title, body, cls = '') {
  previousFocus = document.activeElement;
  $('#dialog-root').innerHTML = `<dialog class="review-dialog ${cls}" aria-labelledby="dialog-title"><div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button data-action="close-dialog" class="icon-button btn" aria-label="Close dialog">${icon('x')}</button></div>${body}</dialog>`;
  const element = $('dialog'); element.showModal();
  element.addEventListener('click', e => { if (e.target === element) { const r = element.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(); } });
}
function closeDialog() { $('dialog')?.close(); $('#dialog-root').innerHTML = ''; previousFocus?.isConnected && previousFocus.focus(); }
function openRepo() {
  if (isStatic) {
    dialog('Review a local repository', `<div class="dialog-body"><p>This online version reviews imported diff files. Create a patch in your repository, then choose <strong>Import diff</strong>.</p><div class="command-example">git diff HEAD &gt; changes.diff</div><p class="field-hint">To browse staged, unstaged, or branch changes directly, <a href="https://github.com/jee1mr/diffy#run">run Diffy on your machine</a>.</p><div class="dialog-footer">${btn('Close', 'close-dialog')}${btn('Import diff', 'import', 'upload', 'btn-primary')}</div></div>`);
    return;
  }
  dialog('Open a local repository', `<form id="repo-form" class="dialog-body"><p class="muted">Review changes directly from a Git repository on this machine.</p><label class="field-label" for="repo-path">Repository path</label><input class="form-control full-width" id="repo-path" name="repo" placeholder="/Users/you/projects/my-app" value="${esc(source.demo || source.imported ? '' : source.repo)}" required autofocus><p class="field-hint">Use the absolute path to your project folder.</p><label class="field-label" for="repo-mode">Compare</label><select id="repo-mode" name="mode" class="form-select full-width"><option value="working">All local changes against HEAD</option><option value="staged">Staged changes</option><option value="unstaged">Unstaged and untracked changes</option><option value="branch">Current branch against a base branch</option></select><label class="field-label" for="base-branch">Base branch <span class="muted">(for branch comparison)</span></label><input class="form-control full-width" id="base-branch" name="base" value="main"><div id="repo-error" role="alert"></div><div class="dialog-footer">${btn('Cancel', 'close-dialog')}<button type="submit" class="btn btn-primary">Open repository</button></div></form>`);
}
async function loadRepo(options, fromDialog = false) {
  if (isStatic) return openRepo();
  if (busy) return;
  busy = true;
  if (fromDialog) { $('#repo-error').textContent = ''; $('#repo-form button[type=submit]').disabled = true; $('#repo-form button[type=submit]').textContent = 'Opening…'; }
  else render();
  try {
    const response = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load changes.');
    const parsed = parseDiff(data.patch);
    adoptSource(data, parsed);
    if (fromDialog) closeDialog();
    toast(parsed.length ? 'Repository changes loaded.' : 'No changes in this comparison.');
  } catch (error) {
    if (fromDialog && $('#repo-error')) { $('#repo-error').textContent = error.message; $('#repo-form button[type=submit]').disabled = false; $('#repo-form button[type=submit]').textContent = 'Open repository'; }
    else toast(error.message);
  } finally { busy = false; render(); }
}
function adoptSource(data, parsed) {
  const history = read('local-review-history', []);
  if (source.snapshot !== data.snapshot && (saved.comments.length || saved.summary)) { write(`source:${source.snapshot}`, source); write('local-review-history', [{ snapshot: source.snapshot, name: source.name, date: Date.now() }, ...history.filter(h => h.snapshot !== source.snapshot)].slice(0, 20)); }
  source = data; files = parsed; saved = read(`review:${data.snapshot}`, { comments: [], viewed: [], summary: '', decision: 'comment' });
  filter = ''; editor = null; draft = ''; collapsed = new Set(saved.viewed); activeFile = files[0]?.path; onlyUnviewed = false; tab = 'files';
  write('local-review-source', data);
}
function importDialog() {
  dialog('Import a diff', `<form id="import-form" class="dialog-body"><p class="muted">Paste a unified diff or choose a <code>.diff</code> or <code>.patch</code> file.</p><div class="command-example">git diff HEAD &gt; changes.diff</div><label for="patch-file" class="field-label">Choose a file</label><input type="file" id="patch-file" accept=".diff,.patch,text/plain"><label class="field-label" for="patch-text">Or paste your diff</label><textarea id="patch-text" class="form-control patch-input" placeholder="diff --git a/src/app.ts b/src/app.ts&#10;…" aria-label="Unified diff"></textarea><div id="import-error" role="alert"></div><div class="dialog-footer">${btn('Cancel', 'close-dialog')}<button class="btn btn-primary" type="submit">Load diff</button></div></form>`);
  $('#patch-file').addEventListener('change', async e => { const file = e.target.files[0]; if (!file) return; if (file.size > 8 * 1024 * 1024) { $('#import-error').textContent = 'Choose a patch smaller than 8 MB.'; return; } $('#patch-text').value = await file.text(); });
}
function reviewDialog() {
  dialog('Finish your review', `<form id="review-form" class="dialog-body"><p class="muted">${saved.comments.length} line comment${saved.comments.length === 1 ? '' : 's'} · ${saved.viewed.length} of ${files.length} files viewed</p><label class="field-label" for="review-summary">Review summary</label><textarea id="review-summary" class="form-control full-width" placeholder="What should change before this becomes a pull request?" rows="5">${esc(saved.summary)}</textarea><div class="review-options">${[['comment', 'Comment', 'Leave feedback without a decision.'], ['approve', 'Looks good', 'Ready to open a pull request.'], ['request-changes', 'Needs changes', 'Address feedback before opening a pull request.']].map(([value, label, desc]) => `<label><input type="radio" name="decision" value="${value}" ${saved.decision === value ? 'checked' : ''}><span><strong>${label}</strong><small>${desc}</small></span></label>`).join('')}</div><div class="local-note">${icon('lock')} Saved locally. Export your review as Markdown to share it or give it to your coding agent.</div><div class="dialog-footer">${btn('Past reviews', 'history')}${btn('Export Markdown', 'export', 'download')}<button type="submit" class="btn btn-primary">Save review</button></div></form>`);
}
function saveSummary() { if ($('#review-summary')) { saved.summary = $('#review-summary').value; saved.decision = $('input[name=decision]:checked')?.value || 'comment'; persist(); } }
function exportReview() {
  saveSummary();
  const text = `# Review: ${source.name}\n\nRepository: ${source.repo}\nComparison: ${source.mode === 'branch' ? `${source.base} ← ${source.branch}` : modeLabel(source.mode)}\nSnapshot: ${source.snapshot}\nDecision: ${saved.decision}\n\n${saved.summary || 'No summary provided.'}\n\n## Line comments\n\n` + saved.comments.map(c => `### ${c.path}:${c.line} (${c.side === 'old' ? 'original' : 'modified'})\n\nStatus: ${c.resolved ? 'Resolved' : 'Open'}\n\n${c.body}\n${(c.replies || []).map(r => `\nReply:\n${r.body}\n`).join('')}`).join('\n') + '\n## Viewed files\n\n' + files.map(f => `- [${saved.viewed.includes(f.path) ? 'x' : ' '}] ${f.path}`).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `${source.name.replace(/[^a-z0-9_-]/gi, '-')}-review.md`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); toast('Review exported as Markdown.');
}
document.addEventListener('click', async e => {
  const target = e.target.closest('[data-action]'); if (!target) return;
  const { action, path, id } = target.dataset;
  if (action === 'history') {
    saveSummary();
    const history = read('local-review-history', []);
    dialog('Past reviews', `<div class="dialog-body"><p class="muted">Reviews are saved per diff snapshot. Open an earlier snapshot to read or export its comments.</p>${history.length ? history.map(h => `<div class="history-row"><span><strong>${esc(h.name)}</strong><small>${new Date(h.date).toLocaleString()}</small></span>${btn('Open', 'restore-review', '', 'btn-sm', `data-id="${h.snapshot}"`)}</div>`).join('') : '<p>No earlier review snapshots yet.</p>'}</div>`); return;
  }
  if (action === 'restore-review') {
    const previous = read(`source:${id}`, null);
    if (previous) { adoptSource(previous, parseDiff(previous.patch)); closeDialog(); render(); toast('Earlier review snapshot opened.'); }
    return;
  }
  if (action === 'open') return openRepo();
  if (action === 'import') return importDialog();
  if (action === 'review') return reviewDialog();
  if (action === 'close-dialog') return closeDialog();
  if (action === 'export') return exportReview();
  if (action === 'refresh') { if (source.demo) { toast('You’re viewing example changes. Open a repository to review your code.'); return; } return loadRepo({ repo: source.repo, mode: source.mode, base: source.base }); }
  if (action === 'compare') {
    if (source.demo || source.imported) return openRepo();
    dialog('Compare branches', `<form id="compare-form" class="dialog-body"><label for="compare-base" class="field-label">Base branch</label><input id="compare-base" list="branches" class="form-control full-width" value="${esc(source.base)}" required><datalist id="branches">${source.branches.map(b => `<option value="${esc(b)}">`).join('')}</datalist><p class="field-hint">Shows changes committed on ${esc(source.branch)} since its common ancestor with the base branch.</p><div class="dialog-footer"><button class="btn btn-primary" type="submit">Compare</button></div></form>`); return;
  }
  if (action === 'files' || action === 'comments') tab = action;
  if (action === 'split' || action === 'unified') { view = action; write('local-review-view', view); }
  if (action === 'toggle-sidebar') write('local-review-sidebar', !read('local-review-sidebar', true));
  if (action === 'collapse') collapsed.has(path) ? collapsed.delete(path) : collapsed.add(path);
  if (action === 'copy-path') { try { await navigator.clipboard.writeText(path); toast('File path copied.'); } catch { toast('Clipboard unavailable. Select the file path to copy it.'); } return; }
  if (action === 'clear-filter') filter = '';
  if (action === 'show-all') onlyUnviewed = false;
  if (action === 'jump') { tab = 'files'; activeFile = path; collapsed.delete(path); onlyUnviewed = false; render(); $(`#file-${files.findIndex(f => f.path === path)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (action === 'add-comment') { if (editor && draft.trim()) { toast('Save or cancel your current comment first.'); return; } editor = { path, side: target.dataset.side, line: Number(target.dataset.line) }; draft = ''; }
  if (action === 'cancel-comment') { editor = null; draft = ''; }
  if (action === 'resolve') { const c = saved.comments.find(c => c.id === id); c.resolved = !c.resolved; persist(); }
  if (action === 'delete-comment') {
    dialog('Delete this comment?', `<div class="dialog-body"><p>This removes the comment and its replies from this local review.</p><div class="dialog-footer">${btn('Cancel', 'close-dialog')}${btn('Delete comment', 'confirm-delete', '', 'btn-danger', `data-id="${id}"`)}</div></div>`); return;
  }
  if (action === 'confirm-delete') { saved.comments = saved.comments.filter(c => c.id !== id); persist(); closeDialog(); }
  if (action === 'reply') replyTo = replyTo === id ? null : id;
  if (action === 'settings') {
    dialog('Diff settings', `<div class="dialog-body settings-body"><label><input type="checkbox" id="wrap-setting" ${wrap ? 'checked' : ''}> Wrap long lines</label><label><input type="checkbox" id="whitespace-setting" ${hideWhitespace ? 'checked' : ''}> Hide whitespace-only line changes</label><p class="muted">Line comments remain attached to the original diff.</p></div>`);
    $('#wrap-setting').onchange = e => { wrap = e.target.checked; render(); };
    $('#whitespace-setting').onchange = e => { hideWhitespace = e.target.checked; render(); }; return;
  }
  if (action === 'shortcuts') { dialog('Keyboard shortcuts', `<div class="dialog-body shortcuts"><p><kbd>/</kbd> Filter files</p><p><kbd>j</kbd> Next file</p><p><kbd>k</kbd> Previous file</p><p><kbd>?</kbd> Keyboard shortcuts</p><p><kbd>Esc</kbd> Close dialog</p><p><kbd>⌘ / Ctrl + Enter</kbd> Save a line comment</p></div>`); return; }
  render();
  if (action === 'add-comment') { $('#comment-body')?.focus(); $('#comment-form')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  if (action === 'reply') $('.reply-form textarea')?.focus();
});
document.addEventListener('input', e => { if (e.target.id === 'comment-body') draft = e.target.value; });
document.addEventListener('change', e => {
  if (e.target.dataset.viewed) { const path = e.target.dataset.viewed; saved.viewed = e.target.checked ? [...new Set([...saved.viewed, path])] : saved.viewed.filter(p => p !== path); e.target.checked ? collapsed.add(path) : collapsed.delete(path); persist(); render(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'repo-form') return loadRepo(Object.fromEntries(new FormData(e.target)), true);
  if (e.target.id === 'compare-form') { const base = $('#compare-base').value; closeDialog(); return loadRepo({ repo: source.repo, mode: 'branch', base }); }
  if (e.target.id === 'comment-form') {
    const body = $('#comment-body').value.trim(); if (!body || !editor) return;
    saved.comments.push({ ...editor, body, id: crypto.randomUUID(), created: Date.now(), resolved: false, replies: [] }); editor = null; draft = ''; persist(); render(); toast('Comment saved to your review.');
  }
  if (e.target.matches('.reply-form')) {
    const body = $('textarea', e.target).value.trim(); if (!body) return;
    saved.comments.find(c => c.id === e.target.dataset.id).replies.push({ body, created: Date.now() }); replyTo = null; persist(); render();
  }
  if (e.target.id === 'review-form') { saveSummary(); closeDialog(); toast('Review saved locally.'); }
  if (e.target.id === 'import-form') {
    try {
      const patch = $('#patch-text').value;
      if (!patch.trim()) throw new Error('Paste a diff or choose a patch file first.');
      if (new Blob([patch]).size > 8 * 1024 * 1024) throw new Error('Import a patch smaller than 8 MB.');
      const parsed = parseDiff(patch);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(patch));
      const snapshot = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      adoptSource({ name: $('#patch-file').files[0]?.name || 'changes.diff', repo: 'Imported patch', branch: 'patch', branches: [], base: 'original', mode: 'working', snapshot, patch, imported: true, skipped: [] }, parsed);
      closeDialog(); render(); toast('Diff imported. Your review is ready.');
    } catch (error) { $('#import-error').textContent = error.message; }
  }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && e.target.id === 'comment-body') { e.preventDefault(); $('#comment-form').requestSubmit(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); $('#file-filter').focus(); }
  if (e.key === '?') $('[data-action=shortcuts]').click();
  if (e.key === 'j' || e.key === 'k') {
    const visible = files.filter(f => f.path.toLowerCase().includes(filter.toLowerCase()));
    const index = Math.max(0, Math.min(visible.length - 1, visible.findIndex(f => f.path === activeFile) + (e.key === 'j' ? 1 : -1)));
    const path = visible[index]?.path; if (path) Array.from(document.querySelectorAll('[data-action=jump]')).find(el => el.dataset.path === path)?.click();
  }
});
render();

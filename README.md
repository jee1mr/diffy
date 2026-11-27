# Diffy

A GitHub-style diff viewer for reviewing local Git changes before opening a pull request. Built with GitHub's Primer CSS and Octicons.

Review staged, unstaged, and branch changes, leave inline comments, and export feedback as Markdown. No GitHub account is required.

**[Open Diffy](https://jeevanmr.com/diffy/)** to import a `.diff` or `.patch` file, review changes, and export feedback entirely in your browser. Run the app locally to open Git repositories directly.

## Run

Requires Node.js 22 or newer, npm, and Git.

```sh
git clone https://github.com/jee1mr/diffy.git
cd diffy
npm ci
npm run dev
```

Open **http://127.0.0.1:4174**. The initial screen is a labeled example repository. Click **Open repository** and enter the absolute path to a local Git repository, or **Import diff** to load a patch.

## Workflow

1. Choose all local changes, staged changes, unstaged/untracked changes, or committed branch changes against a base branch.
2. Filter files and switch between split and unified diffs. Diff settings support line wrapping and hiding whitespace-only line changes.
3. Click **+** next to an original or modified line to comment. Add replies and resolve conversations.
4. Mark files **Viewed** and optionally hide them.
5. Click **Review changes** to save a summary and decision, or export all feedback as Markdown for a teammate or coding agent.

Shortcuts: `/` filters files, `j`/`k` move between files, `?` shows shortcuts, and Cmd/Ctrl+Enter saves a line comment.

## Storage

Git access is read-only. There is no GitHub authentication, PR creation, push, or commit operation. The server binds to loopback. The app sends no code to an external service.

Diffs, comments, and viewed-file state are stored in this browser's localStorage. Each review is tied to its exact diff snapshot. Refreshing changed code starts a separate review so comments cannot silently point at different code. **Review changes → Past reviews** opens earlier reviewed snapshots (up to 20 in the history list). Export important feedback before clearing browser data. Reviews are personal to this browser, not shared live.

## Comparisons and limits

- All local changes: tracked working tree against HEAD, plus untracked files.
- Staged: index against HEAD.
- Unstaged: tracked working tree against index, plus untracked files.
- Branch: current HEAD against the merge base of the selected branch (three-dot diff); excludes uncommitted edits.

Binary and metadata-only changes are listed without text hunks. Untracked symlinks and files over 512 KB are omitted with a notice. Limits: 8 MB per diff, 30,000 displayed lines, and 500 untracked files.

Multi-line selections, GitHub synchronization, syntax-aware parsing for every language, and expanding unchanged context are not implemented.

## Development

```sh
npm test          # Parser anchors and temporary Git repository comparisons
npx playwright install chromium # Once, to install the test browser
npm run test:e2e   # Browser workflows, including a real local repository
npm run build
npm run preview  # Production bundle + local Git API
```

Stop the dev server before preview, since both use port 4174. Static hosting supports imported patches, but opening a local repository requires the Node server.

To use an installed Google Chrome instead of Chromium, run `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`. Browser screenshots and reports are written to the ignored `test-results/` and `playwright-report/` folders. GitHub Actions runs the unit tests, production build, and browser tests on each push and pull request.

## GitHub Pages

Pushes to `main` publish the static app to **https://jeevanmr.com/diffy/** after the local and static browser tests pass. The custom domain is inherited from the account's main GitHub Pages site.

```sh
npm run build:pages
npm run test:pages  # Requires the test browser; supports PLAYWRIGHT_CHANNEL=chrome
npm run preview:pages
```

Open **http://127.0.0.1:4175/diffy/** to preview the hosted version. Imported files, comments, and exports are processed in your browser. The hosted app does not have access to local Git repositories.

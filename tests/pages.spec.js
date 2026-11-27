import { test, expect } from '@playwright/test';

test('static site imports a diff file, persists comments, and exports feedback without an API', async ({ page }) => {
  const errors = [];
  const apiRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname.includes('/api/')) apiRequests.push(request.url());
  });
  await page.goto('./');
  await expect(page).toHaveTitle(/Diffy/);
  await expect(page.locator('.file-box')).toHaveCount(6);
  await page.getByRole('button', { name: 'Open repository', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('This online version reviews imported diff files.');
  await page.getByRole('dialog').getByRole('button', { name: 'Import diff', exact: true }).click();
  const patch = 'diff --git a/app.js b/app.js\n--- a/app.js\n+++ b/app.js\n@@ -1 +1 @@\n-old();\n+newFunction();\n';
  await page.getByLabel('Choose a file').setInputFiles({
    name: 'changes.diff',
    mimeType: 'text/plain',
    buffer: Buffer.from(patch),
  });
  await expect(page.getByRole('textbox', { name: 'Unified diff' })).toHaveValue(patch);
  await page.getByRole('button', { name: 'Load diff', exact: true }).click();
  await expect(page.locator('.file-box')).toHaveCount(1);
  await expect(page.locator('.file-path')).toHaveText('app.js');
  await page.getByRole('button', { name: 'Comment on app.js new line 1', exact: true }).click({ force: true });
  await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('Please document this change.');
  await page.getByRole('button', { name: 'Add review comment', exact: true }).click();
  await page.reload();
  await expect(page.locator('.comment-body')).toHaveText('Please document this change.');
  await page.getByRole('button', { name: /Review changes/ }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Markdown' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('changes-diff-review.md');
  const stream = await download.createReadStream();
  let markdown = '';
  for await (const chunk of stream) markdown += chunk.toString();
  expect(markdown).toContain('Please document this change.');
  expect(markdown).toContain('app.js:1');
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});

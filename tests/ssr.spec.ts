import { expect, test } from '@playwright/test';

test('native server markup works before registration and keeps drafts and listeners after upgrade', async ({ page }) => {
  await page.goto('/tests/ssr-fixture.html');
  expect(await page.evaluate(() => customElements.get('koma-form'))).toBeUndefined();
  const email = page.getByRole('textbox', { name: 'Email', exact: true });
  await email.fill('draft@example.com');
  await page.getByRole('button', { name: 'Submit native form', exact: true }).click();
  await expect(page.locator('#result')).toHaveText('{"email":"draft@example.com"}');
  const original = await page.locator('#original-copy').elementHandle();
  await page.getByRole('button', { name: 'Register client components', exact: true }).click();
  await expect(page.locator('#registration')).toHaveText('Client components registered');
  await expect(email).toHaveValue('draft@example.com');
  expect(await page.locator('#original-copy').evaluate((node, original) => node === original, original)).toBe(true);
  await email.fill('updated@example.com');
  await page.getByRole('button', { name: 'Submit native form', exact: true }).click();
  await expect(page.locator('#result')).toHaveText('{"email":"updated@example.com"}');
});

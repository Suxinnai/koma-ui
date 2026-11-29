import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('mount-state')).toHaveText('mounted');
});

test('native custom-event details update framework state and false is a boolean property', async ({ page }) => {
  const name = page.locator('koma-input').getByRole('textbox', { name: 'Display name', exact: true });
  const subscribed = page.locator('koma-checkbox').getByRole('checkbox', { name: 'Subscribe to updates', exact: true });

  await expect(name).toHaveValue('');
  await expect(subscribed).not.toBeChecked();
  await name.fill('Avery');
  await subscribed.check();
  await expect(page.getByTestId('name-state')).toHaveText('Avery');
  await expect(page.getByTestId('checked-state')).toHaveText('true');
  await expect(page.getByTestId('input-events')).toHaveText('1');
  await expect(page.getByTestId('checkbox-events')).toHaveText('1');

  await page.getByRole('button', { name: 'Replace state', exact: true }).click();
  await expect(name).toHaveValue('Programmatic member');
  await expect(subscribed).toBeChecked();
  await page.getByRole('button', { name: 'Toggle subscription', exact: true }).click();
  await expect(subscribed).not.toBeChecked();
  await expect(page.getByTestId('checked-state')).toHaveText('false');
  // Programmatic setters do not masquerade as user input/change events.
  await expect(page.getByTestId('input-events')).toHaveText('1');
  await expect(page.getByTestId('checkbox-events')).toHaveText('1');

  await subscribed.check();
  await subscribed.uncheck();
  await expect(page.getByTestId('checked-state')).toHaveText('false');
  await expect(page.getByTestId('checkbox-events')).toHaveText('3');
});

test('arrays, nested objects and Node column renderers survive replacement and sorting', async ({ page }) => {
  const table = page.locator('koma-table');
  const names = table.locator('tbody tr td:first-child');
  const badges = table.getByTestId('team-badge');
  const score = table.getByRole('button', { name: 'Score', exact: true });

  await expect(names).toHaveText(['Ada Lovelace', 'Grace Hopper']);
  await expect(badges).toHaveText(['Team: Platform', 'Team: Infrastructure']);
  await expect(badges.first()).toHaveJSProperty('tagName', 'SPAN');
  await expect(table.getByRole('columnheader', { name: 'Team', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Replace state', exact: true }).click();
  await expect(names).toHaveText(['Lin Chen', 'Sam Rivera']);
  await expect(badges).toHaveText(['Updated team: Research', 'Updated team: Design']);
  await expect(table.getByRole('columnheader', { name: 'Squad', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'Team', exact: true })).toHaveCount(0);

  await score.click();
  await expect(page.getByTestId('sort-state')).toHaveText('score:ascending');
  await expect(page.getByTestId('sort-events')).toHaveText('1');
  await expect(names).toHaveText(['Sam Rivera', 'Lin Chen']);
  await expect(badges).toHaveText(['Updated team: Design', 'Updated team: Research']);
  await expect(table.getByRole('columnheader', { name: 'Score', exact: true })).toHaveAttribute('aria-sort', 'ascending');

  await score.click();
  await expect(page.getByTestId('sort-state')).toHaveText('score:descending');
  await expect(page.getByTestId('sort-events')).toHaveText('2');
  await expect(names).toHaveText(['Lin Chen', 'Sam Rivera']);
});

test('native FormData includes successful controls and reset restores framework and element defaults', async ({ page }) => {
  const name = page.locator('koma-input').getByRole('textbox', { name: 'Display name', exact: true });
  const subscribed = page.locator('koma-checkbox').getByRole('checkbox', { name: 'Subscribe to updates', exact: true });
  const read = page.getByRole('button', { name: 'Read FormData', exact: true });
  const submission = page.getByTestId('submission');

  await name.fill('Taylor');
  await subscribed.check();
  await read.click();
  await expect(submission).toContainText('Taylor');
  expect(JSON.parse((await submission.textContent())!)).toEqual({ source: 'example', displayName: 'Taylor', subscribed: 'on' });

  await page.getByRole('button', { name: 'Toggle subscription', exact: true }).click();
  await read.click();
  await expect(submission).not.toContainText('subscribed');
  expect(JSON.parse((await submission.textContent())!)).toEqual({ source: 'example', displayName: 'Taylor' });

  await page.getByRole('button', { name: 'Replace state', exact: true }).click();
  await read.click();
  await expect(submission).toContainText('Programmatic member');
  expect(JSON.parse((await submission.textContent())!)).toEqual({ source: 'example', displayName: 'Programmatic member', subscribed: 'on' });

  await page.getByRole('button', { name: 'Reset form', exact: true }).click();
  await expect(name).toHaveValue('');
  await expect(subscribed).not.toBeChecked();
  await expect(page.getByTestId('name-state')).toHaveText('(empty)');
  await expect(page.getByTestId('checked-state')).toHaveText('false');
  await expect(page.getByTestId('reset-events')).toHaveText('1');
  await expect(page.getByTestId('input-events')).toHaveText('1');
  await expect(page.getByTestId('checkbox-events')).toHaveText('1');
  await read.click();
  await expect(submission).not.toContainText('Programmatic member');
  expect(JSON.parse((await submission.textContent())!)).toEqual({ source: 'example', displayName: '' });

  await subscribed.check();
  await read.click();
  await expect(submission).toContainText('subscribed');
  expect(JSON.parse((await submission.textContent())!)).toEqual({ source: 'example', displayName: '', subscribed: 'on' });
});

test('unmount and remount preserve bound state without multiplying custom-event handlers', async ({ page }) => {
  const name = page.locator('koma-input').getByRole('textbox', { name: 'Display name', exact: true });
  const subscribed = page.locator('koma-checkbox').getByRole('checkbox', { name: 'Subscribe to updates', exact: true });
  const score = page.locator('koma-table').getByRole('button', { name: 'Score', exact: true });
  const toggle = page.getByTestId('mount-toggle');

  await name.fill('First mount');
  await subscribed.check();
  await score.click();
  await expect(page.getByTestId('input-events')).toHaveText('1');
  await expect(page.getByTestId('checkbox-events')).toHaveText('1');
  await expect(page.getByTestId('sort-events')).toHaveText('1');

  for (const count of [2, 3]) {
    await toggle.click();
    await expect(page.getByTestId('mount-state')).toHaveText('unmounted');
    await expect(page.locator('koma-input, koma-checkbox, koma-table')).toHaveCount(0);
    await toggle.click();
    await expect(page.getByTestId('mount-state')).toHaveText('mounted');
    await expect(name).toHaveValue(count === 2 ? 'First mount' : 'Mount 2');
    if (count === 2) await expect(subscribed).toBeChecked();
    else await expect(subscribed).not.toBeChecked();

    await name.fill('Mount ' + count);
    if (count === 2) await subscribed.uncheck();
    else await subscribed.check();
    await score.click();
    await expect(page.getByTestId('name-state')).toHaveText('Mount ' + count);
    await expect(page.getByTestId('checked-state')).toHaveText(String(count === 3));
    await expect(page.getByTestId('sort-state')).toHaveText(count === 2 ? 'score:descending' : 'score:ascending');
    await expect(page.getByTestId('input-events')).toHaveText(String(count));
    await expect(page.getByTestId('checkbox-events')).toHaveText(String(count));
    await expect(page.getByTestId('sort-events')).toHaveText(String(count));
  }
});

import { test, expect } from '@playwright/test';

test('La entrega se abre directamente como archivo local', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('../dist/NEXUS-Abrir.html', import.meta.url).href);
  await expect(page.getByRole('heading', { name: 'Hola, Player One.' })).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(11, 11, 19)');
  await page.getByRole('button', { name: 'Ver biblioteca' }).click();
  await expect(page.locator('.library-card')).toHaveCount(4);
  await page.getByRole('button', { name: 'Ajustes de perfil', exact: true }).click();
  await page.getByLabel('Nombre de perfil').fill('Akira');
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await page.reload();
  await expect(page.getByLabel('Nombre de perfil')).toHaveValue('Akira');
  expect(errors).toEqual([]);
});

test('Genesis: navegación, filtros, detalles y ajustes persistentes', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Hola, Player One.' })).toBeVisible();
  await expect(page.locator('.stat-value').first()).toHaveText('167h');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', await page.evaluate(() => innerWidth));
  await page.screenshot({ path: `test-results/${testInfo.project.name}-dashboard.png`, fullPage: true });

  await page.getByRole('button', { name: 'Ver biblioteca' }).click();
  await expect(page).toHaveURL(/#library$/);
  await expect(page.locator('.library-card')).toHaveCount(4);
  await page.getByRole('textbox', { name: 'Buscar juegos por nombre' }).fill('astral');
  await expect(page.locator('.library-card')).toHaveCount(1);
  await page.locator('.library-card').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Astral Odyssey', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Buscar juegos por nombre' }).fill('no-existe');
  await expect(page.getByRole('heading', { name: 'No hay juegos que coincidan' })).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar todos' }).click();
  await page.getByRole('button', { name: 'Completado', exact: true }).click();
  await expect(page.locator('.library-card')).toHaveCount(1);
  await expect(page.locator('.library-card')).toContainText('Ghost Circuit');
  await page.getByRole('button', { name: 'Todos', exact: true }).click();
  await page.screenshot({ path: `test-results/${testInfo.project.name}-library.png`, fullPage: true });

  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir navegación' }).click();
  await page.getByRole('link', { name: 'Estadísticas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cada partida cuenta.' })).toBeVisible();
  await expect(page.locator('.ranking button')).toHaveCount(4);
  await page.screenshot({ path: `test-results/${testInfo.project.name}-stats.png`, fullPage: true });
  await page.getByRole('button', { name: 'Ajustes de perfil', exact: true }).click();
  await page.getByLabel('Nombre de perfil').fill('Akira');
  await page.getByRole('button', { name: 'Cian eléctrico' }).click();
  await page.getByLabel('Activar animaciones').uncheck();
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByRole('status')).toHaveText('Ajustes guardados en este navegador.');
  await page.reload();
  await expect(page.getByLabel('Nombre de perfil')).toHaveValue('Akira');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'cyan');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'false');
  await page.screenshot({ path: `test-results/${testInfo.project.name}-settings.png`, fullPage: true });
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir navegación' }).click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Akira.' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Hazlo tuyo.' })).toBeVisible();
  expect(errors).toEqual([]);
});

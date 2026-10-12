import { test, expect } from '@playwright/test';
const profile = { id:'76561198000000000',name:'Fixture Steam Player',url:'https://steamcommunity.com/profiles/76561198000000000/' };
const library = { profile, importedAt:'2026-10-12T12:00:00Z',games:[
  {id:10,title:'Fixture Action',minutes:120,recentMinutes:60,analysis:null},
  {id:20,title:'Fixture Puzzle',minutes:60,recentMinutes:0,analysis:null},
  {id:30,title:'Fixture Backlog',minutes:0,recentMinutes:0,analysis:null},
]};
const analysis = { available:true,unlocked:1,total:2,percent:50,checkedAt:'2026-10-12T12:00:00Z',items:[
  {id:'FIRST',name:'Primer paso',description:'Primer logro',unlocked:true,unlockedAt:1700000000,globalPercent:2},
  {id:'NEXT',name:'Siguiente paso',description:'Un logro pendiente',unlocked:false,unlockedAt:null,globalPercent:80},
]};
test('Steam: importa, analiza, guarda favoritos y borra biblioteca sin guardar claves',async({page},testInfo)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/steam/status',route=>route.fulfill({json:{ready:true,configured:false}}));
  await page.route('**/api/steam/import',route=>route.fulfill({json:library}));
  await page.route('**/api/steam/games/10/achievements',route=>route.fulfill({json:analysis}));
  await page.route('**/api/steam/disconnect',route=>route.fulfill({json:{disconnected:true}}));
  await page.goto('/#settings');
  await page.getByLabel('Enlace de perfil o SteamID64').fill(profile.url);
  await page.getByLabel(/Clave privada de Steam Web API/).fill('a'.repeat(32));
  await page.getByRole('button',{name:'Importar biblioteca'}).click();
  await expect(page.getByRole('status')).toContainText('3 juegos');
  await expect(page.getByLabel(/Clave privada de Steam Web API/)).toHaveValue('');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('a'.repeat(32));
  if(testInfo.project.name==='mobile')await page.getByRole('button',{name:'Abrir navegación'}).click();
  await page.getByRole('link',{name:'Biblioteca',exact:true}).click();
  await expect(page.locator('.steam-game-card')).toHaveCount(3);
  await expect(page.locator('.stat').nth(2)).toContainText('0 juegos analizados de 3');
  await page.getByRole('button',{name:'Añadir favorito: Fixture Action'}).click();
  await page.getByRole('button',{name:'Favoritos',exact:true}).click();
  await expect(page.locator('.steam-game-card')).toHaveCount(1);
  await page.locator('.steam-open').click();
  await page.getByRole('button',{name:'Analizar logros',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('1 de 2 logros');
  await expect(page.getByRole('dialog')).toContainText('Tu logro más raro');
  await page.getByRole('button',{name:'Pendientes',exact:true}).click();
  await expect(page.locator('.achievement-list li')).toHaveCount(1);
  await expect(page.locator('.achievement-list')).toContainText('Siguiente paso');
  await page.keyboard.press('Escape');
  await expect(page.locator('.stat').nth(2)).toContainText('1 juegos analizados de 3');
  await page.reload();
  await page.getByRole('button',{name:'Favoritos',exact:true}).click();
  await expect(page.locator('.steam-game-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Todos',exact:true}).click();
  await page.screenshot({path:`test-results/${testInfo.project.name}-steam-library.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
  await page.getByRole('button',{name:'Ajustes de perfil',exact:true}).click();
  await page.getByRole('button',{name:'Desconectar y borrar datos'}).click();
  await expect(page.getByRole('status')).toContainText('Biblioteca eliminada');
  expect(await page.evaluate(()=>localStorage.getItem('nexus-steam-library'))).toBeNull();
  expect(await page.evaluate(()=>localStorage.getItem('nexus-steam-notes'))).toBeNull();
  await expect(page.locator('.demo-badge').first()).toContainText('MODO DEMO');
  expect(errors).toEqual([]);
});
test('Steam: error de privacidad visible y ninguna biblioteca falsa',async({page})=>{
  await page.route('**/api/steam/status',route=>route.fulfill({json:{ready:true,configured:false}}));
  await page.route('**/api/steam/import',route=>route.fulfill({status:403,json:{error:'Steam no expone la biblioteca. Revisa la privacidad.'}}));
  await page.goto('/#settings');
  await page.getByLabel('Enlace de perfil o SteamID64').fill(profile.url);
  await page.getByLabel(/Clave privada de Steam Web API/).fill('a'.repeat(32));
  await page.getByRole('button',{name:'Importar biblioteca'}).click();
  await expect(page.getByRole('alert')).toContainText('privacidad');
  expect(await page.evaluate(()=>localStorage.getItem('nexus-steam-library'))).toBeNull();
});


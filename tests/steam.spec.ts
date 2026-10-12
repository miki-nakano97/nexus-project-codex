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

test('Logros: lote conserva resultados, busca, actualiza y sobrevive a reimportar',async({page},testInfo)=>{
  await page.route('**/api/steam/status',route=>route.fulfill({json:{ready:true,configured:true,achievementRefresh:true}}));
  await page.route('**/api/steam/import',route=>route.fulfill({json:library}));
  let active=0,maximum=0,calls=0;
  await page.route('**/api/steam/games/*/achievements',async route=>{
    active++;maximum=Math.max(maximum,active);calls++;
    const refresh=route.request().postDataJSON().refresh;
    const result=route.request().url().includes('/30/')?{available:false,items:[],message:'No disponibles'}:refresh?{...analysis,unlocked:2,percent:100,items:analysis.items.map(item=>({...item,unlocked:true}))}:analysis;
    await route.fulfill({json:result}); active--;
  });
  await page.addInitScript(value=>{if(!localStorage.getItem('nexus-steam-library'))localStorage.setItem('nexus-steam-library',JSON.stringify(value));},library);
  await page.goto('/#library');
  await page.getByRole('button',{name:'Analizar hasta 10 juegos'}).click();
  await expect(page.getByRole('status')).toContainText('3 de 3');
  expect(maximum).toBe(1);expect(calls).toBe(3);
  await expect(page.locator('.stat').nth(2)).toContainText('2 juegos analizados de 3');
  await expect(page.locator('.steam-game-card').last()).toContainText('NO DISPONIBLE');
  await page.locator('.steam-open').first().click();
  await page.getByLabel('Buscar logros').fill('Siguiente');
  await expect(page.locator('.achievement-list li')).toHaveCount(1);
  await page.getByLabel('Buscar logros').fill('');
  await page.getByLabel('Ordenar logros').selectOption('common');
  await expect(page.locator('.achievement-list li').first()).toContainText('Siguiente');
  await page.getByRole('button',{name:'Actualizar logros',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('2 de 2 logros');
  await page.screenshot({path:testInfo.outputPath('achievements.png')});
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Ajustes de perfil',exact:true}).click();
  await page.getByRole('button',{name:'Actualizar biblioteca',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('3 juegos');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nexus-steam-library')!));
  expect(saved.games[0].analysis.unlocked).toBe(2);
  expect(saved.games[1].analysis.unlocked).toBe(1);
  expect(saved.games[2].analysis.available).toBe(false);
});

test('Rendimiento: preferencias persistentes, portadas desactivadas y bloques de 12',async({page},testInfo)=>{
  const large={...library,games:Array.from({length:30},(_,i)=>({...library.games[0],id:i+1,title:`Juego ${i+1}`}))};
  await page.addInitScript(value=>localStorage.setItem('nexus-steam-library',JSON.stringify(value)),large);
  await page.route('**/api/steam/status',route=>route.fulfill({json:{configured:true}}));
  await page.goto('/#settings');
  await page.getByLabel('Modo ligero: reducir efectos y animaciones').check();
  await page.getByLabel('Cargar portadas de Steam').uncheck();
  await page.getByLabel('Juegos por bloque').selectOption('12');
  await page.getByRole('button',{name:'Guardar ajustes'}).click();
  await page.reload();
  await expect(page.getByLabel('Cargar portadas de Steam')).not.toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-lightweight','true');
  await page.goto('/#library');
  await expect(page.locator('.steam-game-card')).toHaveCount(12);
  await expect(page.locator('.steam-cover img')).toHaveCount(0);
  await page.getByRole('button',{name:'Mostrar 12 juegos más'}).click();
  await expect(page.locator('.steam-game-card')).toHaveCount(24);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
  await page.screenshot({path:testInfo.outputPath('performance.png'),fullPage:true});
});

test('Actualizar logros funciona con un servidor anterior sin cerrar su sesión',async({page})=>{
  const saved={...library,games:[{...library.games[0],analysis}]};
  await page.addInitScript(value=>localStorage.setItem('nexus-steam-library',JSON.stringify(value)),saved);
  const calls:string[]=[];
  await page.route('**/api/steam/status',route=>route.fulfill({json:{configured:true}}));
  await page.route('**/api/steam/import',async route=>{calls.push('import');expect(route.request().postDataJSON()).toEqual({profile:profile.url});await route.fulfill({json:library});});
  await page.route('**/api/steam/games/10/achievements',async route=>{calls.push('analysis');await route.fulfill({json:analysis});});
  await page.goto('/#library');await page.locator('.steam-open').click();
  await page.getByRole('button',{name:'Actualizar logros',exact:true}).click();
  await expect(page.getByRole('button',{name:'Actualizar logros',exact:true})).toBeEnabled();
  expect(calls).toEqual(['import','analysis']);
});

test('Detener la cola conserva el juego en curso y no consulta los siguientes',async({page})=>{
  await page.addInitScript(value=>localStorage.setItem('nexus-steam-library',JSON.stringify(value)),library);
  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  let calls=0;
  await page.route('**/api/steam/games/*/achievements',async route=>{calls++;await gate;await route.fulfill({json:analysis});});
  await page.goto('/#library');
  await page.getByRole('button',{name:'Analizar hasta 10 juegos'}).click();
  await expect.poll(()=>calls).toBe(1);
  await page.getByRole('button',{name:'Detener cola'}).click();release();
  await expect(page.getByRole('status')).toContainText('1 de 3');
  expect(calls).toBe(1);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nexus-steam-library')!));
  expect(saved.games[0].analysis.unlocked).toBe(1);expect(saved.games[1].analysis).toBeNull();
});

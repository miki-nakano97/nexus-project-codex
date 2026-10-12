import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { SteamClient, parseProfile } from './steam.mjs';
import { createNexusServer } from './index.mjs';
const key = 'a'.repeat(32);
const id = '76561198000000000';
function fixture(overrides = {}) {
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url.pathname);
    assert.equal(url.hostname, 'api.steampowered.com');
    assert.equal(url.searchParams.get('key'), key);
    const defaults = {
      '/ISteamUser/ResolveVanityURL/v1/': {response:{success:1,steamid:id}},
      '/ISteamUser/GetPlayerSummaries/v2/': {response:{players:[{steamid:id,personaname:'Fixture Player'}]}},
      '/IPlayerService/GetOwnedGames/v1/': {response:{game_count:2,games:[{appid:10,name:'Fixture Game',playtime_forever:120,playtime_2weeks:30},{appid:20,name:'Empty Game',playtime_forever:0}]}},
      '/ISteamUserStats/GetPlayerAchievements/v1/': {playerstats:{success:true,achievements:[{apiname:'FIRST',achieved:1,unlocktime:1700000000},{apiname:'SECRET',achieved:0,unlocktime:0}]}},
      '/ISteamUserStats/GetSchemaForGame/v2/': {game:{availableGameStats:{achievements:[{name:'FIRST',displayName:'Primer paso',description:'El primer logro',hidden:0},{name:'SECRET',displayName:'Spoiler',description:'No mostrar',hidden:1}]}}},
      '/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/': {achievementpercentages:{achievements:[{name:'FIRST',percent:2},{name:'SECRET',percent:60}]}},
    };
    const value = overrides[url.pathname] ?? defaults[url.pathname];
    if (value instanceof Error) throw value;
    return value instanceof Response ? value : Response.json(value);
  };
  return { calls, fetchImpl };
}
test('Valida SteamID y enlaces sin permitir hosts externos', () => {
  assert.deepEqual(parseProfile(`https://steamcommunity.com/profiles/${id}/`), {steamid:id});
  assert.deepEqual(parseProfile('https://steamcommunity.com/id/player/'), {vanity:'player'});
  for(const input of ['https://steamcommunity.com.evil.test/id/player','http://steamcommunity.com/id/player','https://steamcommunity.com@evil.test/id/player','file:///secret','https://127.0.0.1/id/player','123','https://steamcommunity.com/profiles/123']) assert.throws(()=>parseProfile(input));
});
test('Importa biblioteca y convierte correctamente horas sin fabricar logros', async () => {
  const mock=fixture(); const value=await new SteamClient(key,mock.fetchImpl).importProfile('https://steamcommunity.com/id/player');
  assert.equal(value.profile.id,id); assert.equal(value.games.length,2); assert.equal(value.games[0].minutes,120); assert.equal(value.games[0].analysis,null); assert.ok(!JSON.stringify(value).includes(key));
});
test('Distingue biblioteca privada de biblioteca pública vacía', async () => {
  await assert.rejects(new SteamClient(key,fixture({'/IPlayerService/GetOwnedGames/v1/':{response:{}}}).fetchImpl).importProfile(id),/no expone/);
  const empty=await new SteamClient(key,fixture({'/IPlayerService/GetOwnedGames/v1/':{response:{game_count:0}}}).fetchImpl).importProfile(id);
  assert.deepEqual(empty.games,[]);
});
test('Analiza progreso, rareza y oculta spoilers sin desbloquear', async () => {
  const result=await new SteamClient(key,fixture().fetchImpl).achievements(id,10);
  assert.equal(result.total,2); assert.equal(result.unlocked,1); assert.equal(result.percent,50);
  assert.equal(result.items[0].globalPercent,2); assert.equal(result.items[1].name,'Logro oculto'); assert.ok(!JSON.stringify(result).includes('Spoiler'));
});
test('Datos no disponibles y listas vacías nunca se consideran 100 %', async () => {
  const unavailable=await new SteamClient(key,fixture({'/ISteamUserStats/GetPlayerAchievements/v1/':{playerstats:{success:false}}}).fetchImpl).achievements(id,10);
  assert.equal(unavailable.available,false); assert.equal(unavailable.percent,undefined);
  const empty=await new SteamClient(key,fixture({'/ISteamUserStats/GetPlayerAchievements/v1/':{playerstats:{success:true,achievements:[]}}}).fetchImpl).achievements(id,10);
  assert.equal(empty.percent,null); assert.equal(empty.total,0);
});
test('No filtra claves en errores y permite análisis sin rareza global', async () => {
  await assert.rejects(new SteamClient(key,fixture({'/ISteamUser/GetPlayerSummaries/v2/':new Error(`upstream ${key}`)}).fetchImpl).importProfile(id), error=>!error.message.includes(key)&&error.status===502);
  const result=await new SteamClient(key,fixture({'/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/':new Error('network')}).fetchImpl).achievements(id,10);
  assert.equal(result.available,true); assert.equal(result.items[0].globalPercent,null);
});
test('El redondeo no concede 100 % cuando queda un logro', async () => {
  const achievements=Array.from({length:200},(_,index)=>({apiname:`A${index}`,achieved:index<199?1:0,unlocktime:0}));
  const result=await new SteamClient(key,fixture({'/ISteamUserStats/GetPlayerAchievements/v1/':{playerstats:{success:true,achievements}}}).fetchImpl).achievements(id,10);
  assert.equal(result.unlocked,199); assert.equal(result.total,200); assert.equal(result.percent,99);
});
test('Servidor local bloquea orígenes externos, juegos ajenos y borra sesión', async () => {
  const mock=fixture(); const server=createNexusServer({fetchImpl:mock.fetchImpl});
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,input={},origin=base)=>fetch(base+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(input)});
  try {
    assert.equal((await post('/api/steam/import',{profile:id,apiKey:key},'https://evil.test')).status,403);
    assert.equal(mock.calls.length,0);
    const imported=await post('/api/steam/import',{profile:id,apiKey:key}); assert.equal(imported.status,200); assert.ok(!(await imported.text()).includes(key));
    assert.equal((await post('/api/steam/games/999/achievements')).status,404);
    const first=await post('/api/steam/games/10/achievements'); assert.equal((await first.json()).percent,50);
    const before=mock.calls.length; await post('/api/steam/games/10/achievements'); assert.equal(mock.calls.length,before);
    await post('/api/steam/games/10/achievements',{refresh:true}); assert.equal(mock.calls.length,before+3);
    assert.equal((await post('/api/steam/import',null)).status,400);
    await post('/api/steam/disconnect'); assert.equal((await post('/api/steam/games/10/achievements')).status,409);
    const status=await (await fetch(base+'/api/steam/status')).json(); assert.equal(status.configured,false);
    assert.equal((await post('/api/steam/import',{profile:id})).status,400);
  } finally { server.close(); await once(server,'close'); }
});

test('Las consultas compartidas no devuelven datos tras desconectar', async () => {
  const mock=fixture(); let release; let started;
  const waiting=new Promise(resolve=>{started=resolve;});
  const gate=new Promise(resolve=>{release=resolve;});
  const server=createNexusServer({fetchImpl:async url=>{if(url.pathname.includes('GetPlayerAchievements')){started();await gate;}return mock.fetchImpl(url);}});
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,input={})=>fetch(base+path,{method:'POST',headers:{origin:base,'Content-Type':'application/json'},body:JSON.stringify(input)});
  try {
    await post('/api/steam/import',{profile:id,apiKey:key});
    const first=post('/api/steam/games/10/achievements'); await waiting;
    const second=post('/api/steam/games/10/achievements');
    await post('/api/steam/disconnect'); release();
    assert.equal((await first).status,409); assert.equal((await second).status,409);
    assert.equal(mock.calls.filter(path=>path.includes('GetPlayerAchievements')).length,1);
  } finally { release(); server.close(); await once(server,'close'); }
});

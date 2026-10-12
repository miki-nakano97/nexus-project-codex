export class SteamError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function parseProfile(input) {
  if (typeof input !== 'string' || input.length > 300) throw new SteamError('Introduce un enlace de perfil de Steam o su SteamID64.');
  const value = input.trim();
  if (/^765\d{14}$/.test(value)) return { steamid: value };
  let url;
  try { url = new URL(value); } catch { throw new SteamError('El enlace de perfil no es válido.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'steamcommunity.com' || url.port || url.username || url.password) throw new SteamError('Usa un enlace https://steamcommunity.com/profiles/... o /id/...');
  const match = url.pathname.match(/^\/(profiles|id)\/([A-Za-z0-9_-]{1,100})\/?$/);
  if (!match) throw new SteamError('Usa el enlace del perfil, no una página de juegos o inventario.');
  if (match[1] === 'profiles') {
    if (!/^765\d{14}$/.test(match[2])) throw new SteamError('El SteamID64 debe tener 17 cifras y empezar por 765.');
    return { steamid: match[2] };
  }
  return { vanity: match[2] };
}

const methods = new Set(['ISteamUser/ResolveVanityURL/v1/', 'ISteamUser/GetPlayerSummaries/v2/', 'IPlayerService/GetOwnedGames/v1/', 'ISteamUserStats/GetPlayerAchievements/v1/', 'ISteamUserStats/GetSchemaForGame/v2/', 'ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/']);
const number = value => Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
export class SteamClient {
  constructor(key, fetchImpl = fetch) {
    if (!/^[a-fA-F0-9]{32}$/.test(key || '')) throw new SteamError('Falta una clave válida de Steam Web API (32 caracteres).');
    this.key = key;
    this.fetchImpl = fetchImpl;
  }
  async call(method, params = {}) {
    if (!methods.has(method)) throw new SteamError('Consulta no permitida.');
    const url = new URL(`https://api.steampowered.com/${method}`);
    url.search = new URLSearchParams({ key: this.key, format: 'json', ...params }).toString();
    let response;
    try { response = await this.fetchImpl(url, { signal: AbortSignal.timeout(12000), redirect: 'error' }); }
    catch { throw new SteamError('No se pudo conectar con Steam. Inténtalo de nuevo.', 502); }
    if ([401, 403].includes(response.status)) throw new SteamError('Steam ha rechazado la clave o el acceso a estos datos.', 403);
    if (response.status === 429) throw new SteamError('Steam ha limitado las consultas. Espera un momento y vuelve a intentarlo.', 429);
    if (!response.ok) throw new SteamError('Steam no ha podido devolver los datos. Inténtalo de nuevo.', 502);
    try { return await response.json(); } catch { throw new SteamError('Steam ha devuelto una respuesta no válida.', 502); }
  }
  async importProfile(input) {
    let { steamid, vanity } = parseProfile(input);
    if (vanity) {
      const resolved = await this.call('ISteamUser/ResolveVanityURL/v1/', { vanityurl: vanity });
      steamid = resolved.response?.steamid;
      if (!/^765\d{14}$/.test(steamid || '')) throw new SteamError('No se encuentra ese perfil de Steam.', 404);
    }
    const summaries = await this.call('ISteamUser/GetPlayerSummaries/v2/', { steamids: steamid });
    const player = summaries.response?.players?.find(item => item.steamid === steamid);
    if (!player) throw new SteamError('No se encuentra ese perfil de Steam.', 404);
    const owned = await this.call('IPlayerService/GetOwnedGames/v1/', { steamid, include_appinfo: '1', include_played_free_games: '1' });
    const response = owned.response;
    if (!response || !Number.isInteger(response.game_count) || (response.game_count > 0 && !Array.isArray(response.games))) {
      throw new SteamError('Steam no expone la biblioteca. En Privacidad, pon «Detalles de los juegos» en Público y permite mostrar las horas.', 403);
    }
    const games = (response.games || []).filter(item => Number.isInteger(item.appid) && item.appid > 0).map(item => ({
      id: item.appid, title: String(item.name || `Steam App ${item.appid}`), minutes: number(item.playtime_forever),
      recentMinutes: number(item.playtime_2weeks), analysis: null,
    })).sort((a,b) => b.minutes - a.minutes);
    return { profile: { id: steamid, name: String(player.personaname || 'Steam Player'), url: `https://steamcommunity.com/profiles/${steamid}/` }, games, importedAt: new Date().toISOString() };
  }
  async achievements(steamid, appid) {
    // Fetch the player first: unavailable data must never become a zero or a completed game.
    const player = await this.call('ISteamUserStats/GetPlayerAchievements/v1/', { steamid, appid: String(appid), l: 'spanish' });
    if (!player.playerstats?.success) return { available: false, message: 'Steam no expone los logros de este juego. Puede no tener logros o sus estadísticas pueden ser privadas.', items: [] };
    if (!Array.isArray(player.playerstats.achievements)) return { available: false, message: 'Steam no ha devuelto una lista de logros para este juego.', items: [] };
    const results = await Promise.allSettled([
      this.call('ISteamUserStats/GetSchemaForGame/v2/', { appid: String(appid), l: 'spanish' }),
      this.call('ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/', { gameid: String(appid) }),
    ]);
    const schema = results[0].status === 'fulfilled' ? results[0].value.game?.availableGameStats?.achievements || [] : [];
    const globals = results[1].status === 'fulfilled' ? results[1].value.achievementpercentages?.achievements || [] : [];
    const names = new Map(schema.map(item => [item.name, item]));
    const rarity = new Map(globals.map(item => [item.name, Number(item.percent)]));
    const items = player.playerstats.achievements.map(item => {
      const info = names.get(item.apiname);
      const unlocked = item.achieved === 1;
      const hidden = info?.hidden === 1 && !unlocked;
      const percent = rarity.get(item.apiname);
      return { id: String(item.apiname), name: hidden ? 'Logro oculto' : String(info?.displayName || item.name || item.apiname), description: hidden ? 'Se revelará cuando lo desbloquees.' : String(info?.description || item.description || ''), unlocked, unlockedAt: unlocked && item.unlocktime ? number(item.unlocktime) : null, globalPercent: Number.isFinite(percent) && percent >= 0 && percent <= 100 ? percent : null };
    });
    const unlocked = items.filter(item => item.unlocked).length;
    const percent = items.length ? (unlocked === items.length ? 100 : Math.min(99, Math.round(unlocked / items.length * 100))) : null;
    return { available: true, items, unlocked, total: items.length, percent, checkedAt: new Date().toISOString() };
  }
}

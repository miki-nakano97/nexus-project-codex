export type Achievement = { id: string; name: string; description: string; unlocked: boolean; unlockedAt: number | null; globalPercent: number | null };
export type Analysis = { available: boolean; message?: string; items: Achievement[]; unlocked?: number; total?: number; percent?: number | null; checkedAt?: string };
export type SteamGame = { id: number; title: string; minutes: number; recentMinutes: number; analysis: Analysis | null };
export type SteamLibrary = { profile: { id: string; name: string; url: string }; games: SteamGame[]; importedAt: string };
function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function validAchievement(value: unknown): value is Achievement {
  if (!record(value)) return false;
  return typeof value.id === 'string' && value.id.length > 0 && typeof value.name === 'string' && typeof value.description === 'string'
    && typeof value.unlocked === 'boolean'
    && (value.unlockedAt === null || (typeof value.unlockedAt === 'number' && Number.isFinite(value.unlockedAt) && value.unlockedAt >= 0 && value.unlockedAt <= 8640000000000))
    && (value.globalPercent === null || (typeof value.globalPercent === 'number' && Number.isFinite(value.globalPercent) && value.globalPercent >= 0 && value.globalPercent <= 100));
}
function restoreAnalysis(value: unknown): Analysis | null {
  if (!record(value) || typeof value.available !== 'boolean' || !Array.isArray(value.items)) return null;
  if (!value.items.every(validAchievement) || new Set(value.items.map(item => item.id)).size !== value.items.length) return null;
  const checkedAt = typeof value.checkedAt === 'string' && Number.isFinite(Date.parse(value.checkedAt)) ? value.checkedAt : undefined;
  if (!value.available) return {available:false, items:[], message:typeof value.message === 'string' ? value.message : 'Steam no ha facilitado los logros de este juego.', checkedAt};
  const items = value.items;
  const unlocked = items.filter(item=>item.unlocked).length;
  const total = items.length;
  return {available:true, items, unlocked, total, percent:total ? unlocked === total ? 100 : Math.min(99,Math.round(unlocked/total*100)) : null, checkedAt};
}
export function readLibrary(): SteamLibrary | null {
  try {
    const value = JSON.parse(localStorage.getItem('nexus-steam-library') || 'null');
    if (!value || !/^765\d{14}$/.test(value.profile?.id) || typeof value.profile?.name !== 'string' || !Array.isArray(value.games)) return null;
    if (!value.games.every((game: SteamGame) => game && Number.isInteger(game.id) && game.id > 0 && typeof game.title === 'string' && Number.isFinite(game.minutes) && game.minutes >= 0 && Number.isFinite(game.recentMinutes) && game.recentMinutes >= 0)) return null;
    // A damaged analysis must not discard the rest of the user's library.
    value.games = value.games.map((game: SteamGame) => ({...game, analysis:restoreAnalysis(game.analysis)}));
    value.profile.url = `https://steamcommunity.com/profiles/${value.profile.id}/`;
    return value;
  } catch { return null; }
}
export async function steamRequest<T>(path: string, input?: object, timeoutMs = 60000): Promise<T> {
  if (location.protocol === 'file:') throw new Error('Para conectar con Steam, abre la versión local con Iniciar-NEXUS.cmd. El archivo HTML permite usar la demo y consultar datos ya guardados.');
  let response: Response;
  try { response = await fetch(path, { method: input ? 'POST' : 'GET', headers: input ? { 'Content-Type': 'application/json' } : {}, body: input ? JSON.stringify(input) : undefined, signal: AbortSignal.timeout(timeoutMs) }); }
  catch { throw new Error('No se pudo conectar. Comprueba que la ventana de NEXUS sigue abierta y que tienes Internet.'); }
  let data;
  try { data = await response.json(); } catch { throw new Error('Abre NEXUS con Iniciar-NEXUS.cmd para activar la conexión con Steam.'); }
  if (!response.ok) throw new Error(data.error || 'Steam no ha podido devolver los datos.');
  return data;
}
export function hours(minutes: number) { return (minutes / 60).toLocaleString('es-ES', { maximumFractionDigits: 1 }); }

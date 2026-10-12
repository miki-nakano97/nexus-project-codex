export type Achievement = { id: string; name: string; description: string; unlocked: boolean; unlockedAt: number | null; globalPercent: number | null };
export type Analysis = { available: boolean; message?: string; items: Achievement[]; unlocked?: number; total?: number; percent?: number | null; checkedAt?: string };
export type SteamGame = { id: number; title: string; minutes: number; recentMinutes: number; analysis: Analysis | null };
export type SteamLibrary = { profile: { id: string; name: string; url: string }; games: SteamGame[]; importedAt: string };
export function readLibrary(): SteamLibrary | null {
  try {
    const value = JSON.parse(localStorage.getItem('nexus-steam-library') || 'null');
    if (!value || !/^765\d{14}$/.test(value.profile?.id) || typeof value.profile?.name !== 'string' || !Array.isArray(value.games)) return null;
    if (!value.games.every((game: SteamGame) => Number.isInteger(game.id) && game.id > 0 && typeof game.title === 'string' && Number.isFinite(game.minutes) && game.minutes >= 0 && Number.isFinite(game.recentMinutes) && game.recentMinutes >= 0 && (!game.analysis || (typeof game.analysis.available === 'boolean' && Array.isArray(game.analysis.items))))) return null;
    value.profile.url = `https://steamcommunity.com/profiles/${value.profile.id}/`;
    return value;
  } catch { return null; }
}
export async function steamRequest<T>(path: string, input?: object): Promise<T> {
  if (location.protocol === 'file:') throw new Error('Para conectar con Steam, abre la versión local con Iniciar-NEXUS.cmd. El archivo HTML permite usar la demo y consultar datos ya guardados.');
  let response: Response;
  try { response = await fetch(path, { method: input ? 'POST' : 'GET', headers: input ? { 'Content-Type': 'application/json' } : {}, body: input ? JSON.stringify(input) : undefined, signal: AbortSignal.timeout(60000) }); }
  catch { throw new Error('No se pudo conectar. Comprueba que la ventana de NEXUS sigue abierta y que tienes Internet.'); }
  let data;
  try { data = await response.json(); } catch { throw new Error('Abre NEXUS con Iniciar-NEXUS.cmd para activar la conexión con Steam.'); }
  if (!response.ok) throw new Error(data.error || 'Steam no ha podido devolver los datos.');
  return data;
}
export function hours(minutes: number) { return (minutes / 60).toLocaleString('es-ES', { maximumFractionDigits: 1 }); }

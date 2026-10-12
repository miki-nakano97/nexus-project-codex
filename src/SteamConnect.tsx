import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Link2, LoaderCircle, RefreshCw, Unplug } from 'lucide-react';
import { steamRequest, type SteamLibrary } from './steam';

export default function SteamConnect({ library, onImport, onDisconnect }: { library: SteamLibrary | null; onImport: (value: SteamLibrary) => void; onDisconnect: () => boolean }) {
  const [profile, setProfile] = useState(library?.profile.url || new URLSearchParams(location.search).get('profile') || '');
  const [key, setKey] = useState('');
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { if (location.protocol !== 'file:') steamRequest<{configured: boolean}>('/api/steam/status').then(value => setConfigured(value.configured)).catch(() => {}); }, []);
  async function connect() {
    setBusy(true); setError(''); setMessage('');
    try {
      const value = await steamRequest<SteamLibrary>('/api/steam/import', { profile, apiKey: key.trim() || undefined });
      if (library?.profile.id === value.profile.id) {
        const previous = new Map(library.games.map(game => [game.id, game.analysis]));
        value.games = value.games.map(game => ({...game, analysis: previous.get(game.id) ?? null}));
      }
      setKey(''); setConfigured(true); onImport(value); setMessage(`Biblioteca de ${value.profile.name} importada: ${value.games.length} juegos.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo importar Steam.'); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    setBusy(true); setError(''); setMessage('');
    const deleted = onDisconnect();
    setConfigured(false); setKey('');
    if (deleted) setMessage('Biblioteca eliminada de este navegador.');
    else setError('El navegador no ha permitido borrar todos los datos guardados. Inténtalo de nuevo.');
    try { if (location.protocol !== 'file:') await steamRequest('/api/steam/disconnect', {}, 5000); }
    catch { setError(`${deleted ? 'Los datos locales se han borrado.' : 'No se han podido borrar todos los datos locales.'} No se pudo confirmar el cierre de la sesión del servidor. Si NEXUS sigue ejecutándose, cierra su ventana para retirar la clave de memoria.`); }
    finally { setBusy(false); }
  }
  return <section className="steam-connect panel"><div className="section-heading"><div><p className="eyebrow">NEXUS / STEAM</p><h2>Conecta tu universo real</h2></div><Link2 size={25}/></div><p>Importa un perfil público, sus juegos y horas. Después, abre cada juego para analizar sus logros.</p>
    {library && <div className="steam-connected"><Check size={17}/><span><strong>{library.profile.name}</strong> · {library.games.length} juegos guardados</span><a href={library.profile.url} target="_blank" rel="noreferrer">Ver perfil <ArrowUpRight size={14}/></a></div>}
    {location.protocol === 'file:' && <p className="steam-info">Para consultar Steam, extrae la entrega completa y abre <strong>Iniciar-NEXUS.cmd</strong>. La conexión necesita el componente local; este HTML sigue funcionando como demo.</p>}
    <form onSubmit={event => {event.preventDefault();connect();}}><div className="steam-fields"><label>Enlace de perfil o SteamID64<input value={profile} disabled={busy} required placeholder="https://steamcommunity.com/profiles/…" autoComplete="off" onChange={event => setProfile(event.target.value)}/></label><label>Clave privada de Steam Web API{configured && <small>La sesión local ya tiene una clave. Puedes dejar este campo vacío.</small>}<input type="password" value={key} disabled={busy} autoComplete="off" placeholder={configured ? 'Clave configurada en esta sesión' : 'Pega la clave solo aquí'} onChange={event => setKey(event.target.value)}/></label></div><p className="steam-key-note">La clave se utiliza en tu ordenador y se envía a Steam para consultar los datos. Se mantiene en memoria hasta desconectar o cerrar NEXUS; no se guarda en el navegador ni en el repositorio. <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noreferrer">Obtener la clave en Steam <ArrowUpRight size={12}/></a></p><div className="steam-buttons"><button className="primary-button" disabled={busy || location.protocol === 'file:'} type="submit">{busy ? <LoaderCircle size={17} className="spinner"/> : library ? <RefreshCw size={17}/> : <Link2 size={17}/>} {busy ? 'Consultando Steam…' : library ? 'Actualizar biblioteca' : 'Importar biblioteca'}</button>{library && <button className="secondary-button" type="button" disabled={busy} onClick={disconnect}><Unplug size={16}/> Desconectar y borrar datos</button>}</div></form>
    {error && <p className="steam-error" role="alert">{error}</p>}{message && <p className="steam-success" role="status">{message}</p>}<p className="steam-key-note">En Steam, «Detalles de los juegos» debe ser público. Importar un perfil no verifica que seas su propietario y no permite acceder a datos privados.</p>
  </section>;
}

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Clock3, Gamepad2, LoaderCircle, Search, Star, Trophy, X } from 'lucide-react';
import { hours, steamRequest, type SteamGame, type SteamLibrary, type Analysis } from './steam';

type Notes = Record<string, { favorite?: boolean; goal?: boolean }>;
function readNotes(): Notes { try { const value = JSON.parse(localStorage.getItem('nexus-steam-notes') || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; } }
export default function SteamHub({ page, library, onUpdate, navigate, covers, pageSize }: { covers: boolean; pageSize: number; page: 'dashboard' | 'library' | 'stats'; library: SteamLibrary; onUpdate: (value: SteamLibrary) => void; navigate: (page: 'library' | 'settings') => void }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Todos');
  const [sort, setSort] = useState('hours');
  const [limit, setLimit] = useState(pageSize);
  const [notes, setNotes] = useState(readNotes);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [achievementFilter, setAchievementFilter] = useState('Todos');
  const latest = useRef(library);
  latest.current = library;
  const mounted = useRef(false);
  const running = useRef(false);
  const stop = useRef(false);
  const [batch, setBatch] = useState('');
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; stop.current = true; }; }, []);
  useEffect(() => () => { stop.current = true; }, [page]);
  const game = library.games.find(item => item.id === selected);
  const analyzed = library.games.filter(item => item.analysis?.available);
  const unlocked = analyzed.reduce((sum,item) => sum + (item.analysis?.unlocked || 0),0);
  const total = analyzed.reduce((sum,item) => sum + (item.analysis?.total || 0),0);
  const complete = analyzed.filter(item => (item.analysis?.total || 0) > 0 && item.analysis?.unlocked === item.analysis?.total);
  const totalMinutes = library.games.reduce((sum,item) => sum + item.minutes,0);
  const recentMinutes = library.games.reduce((sum,item) => sum + item.recentMinutes,0);
  const noteKey = (id: number) => `${library.profile.id}:${id}`;
  useEffect(() => { setLimit(pageSize); }, [query,filter,sort,pageSize]);
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement;
    const dialog = document.querySelector<HTMLDialogElement>('.steam-dialog');
    dialog?.showModal();
    return () => { dialog?.close(); previous?.focus(); };
  }, [selected]);
  function toggle(id: number, type: 'favorite' | 'goal') {
    const key = noteKey(id);
    const next = { ...notes, [key]: {...notes[key], [type]: !notes[key]?.[type]} };
    try { localStorage.setItem('nexus-steam-notes', JSON.stringify(next)); setNotes(next); } catch { setError('No se pudo guardar la selección en este navegador.'); }
  }
  async function fetchAnalysis(target: SteamGame) {
    if (target.analysis) {
      const status = await steamRequest<{achievementRefresh?: boolean}>('/api/steam/status');
      // Older running servers keep the key in memory. Reimport the same profile to
      // invalidate their cache without restarting or discarding saved analyses.
      if (!status.achievementRefresh) await steamRequest('/api/steam/import', {profile:latest.current.profile.url});
    }
    const analysis = await steamRequest<Analysis>(`/api/steam/games/${target.id}/achievements`, {refresh:Boolean(target.analysis)});
    if (!mounted.current) return;
    const current = latest.current;
    const next = {...current,games:current.games.map(item=>item.id===target.id?{...item,analysis}:item)};
    latest.current = next;
    onUpdate(next);
  }
  async function analyze(target: SteamGame) {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try { await fetchAnalysis(target); }
    catch (cause) { if(mounted.current)setError(cause instanceof Error ? cause.message : 'No se pudo analizar el juego.'); }
    finally { running.current = false; if(mounted.current)setBusy(false); }
  }
  async function analyzeBatch() {
    if (running.current) return;
    const targets = filtered.filter(item=>!item.analysis).slice(0,10);
    running.current = true; stop.current = false; setBusy(true); setError('');
    let done = 0;
    try {
      for (const target of targets) {
        if (stop.current || !mounted.current) break;
        setBatch(`Consultando ${done+1} de ${targets.length}: ${target.title}`);
        await fetchAnalysis(target); done++;
      }
    } catch(cause) { if(mounted.current)setError(cause instanceof Error?cause.message:'No se pudo completar el lote.'); }
    finally { running.current=false; if(mounted.current){setBusy(false);setBatch(`Consulta finalizada: ${done} de ${targets.length} juegos.`);} }
  }
  function open(target: SteamGame) { setSelected(target.id); setError(''); setAchievementFilter('Todos'); }
  const filtered = library.games.filter(item => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()) && (filter === 'Todos' || filter === 'Objetivos' && notes[noteKey(item.id)]?.goal || filter === 'Sin analizar' && !item.analysis || filter === 'Sin jugar' && item.minutes === 0 || filter === 'Favoritos' && notes[noteKey(item.id)]?.favorite || filter === '100 % logros' && item.analysis?.available && item.analysis?.unlocked === item.analysis?.total && (item.analysis?.total || 0) > 0));
  filtered.sort((a,b) => sort === 'name' ? a.title.localeCompare(b.title,'es') : sort === 'recent' ? b.recentMinutes-a.recentMinutes : b.minutes-a.minutes);
  const cards = (items: SteamGame[]) => <div className="steam-game-grid">{items.map(item => <article className="steam-game-card panel" key={item.id}><button className="steam-open" onClick={() => open(item)}><div className={`steam-cover ${covers ? '' : 'no-cover'}`}>{covers && <img src={`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`} alt="" loading="lazy" onError={event => {event.currentTarget.style.display='none';}}/>}<Gamepad2 className="cover-fallback" size={35}/></div><div className="game-info"><span className="genre">STEAM · {item.analysis?.available ? 'ANALIZADO' : item.analysis ? 'NO DISPONIBLE' : 'SIN ANALIZAR'}</span><h3>{item.title}</h3><div className="game-meta"><span><Clock3 size={14}/>{hours(item.minutes)} h</span><span><Trophy size={14}/>{item.analysis?.available ? `${item.analysis.unlocked}/${item.analysis.total}` : item.analysis ? 'No disponibles' : 'Por consultar'}</span></div>{item.analysis?.available && item.analysis.total ? <><div className="progress-label"><span>Logros desbloqueados</span><strong>{item.analysis.percent} %</strong></div><div className="progress-track"><div style={{width:`${item.analysis.percent}%`}}/></div></> : <p className="steam-card-note">{item.analysis ? item.analysis.available ? 'Sin logros consultables' : 'Steam no ha facilitado los logros' : item.minutes === 0 ? 'Aún no has jugado' : 'Abrir para consultar los logros'}</p>}</div></button><div className="steam-card-actions"><button className={notes[noteKey(item.id)]?.favorite ? 'marked' : ''} aria-label={`${notes[noteKey(item.id)]?.favorite ? 'Quitar' : 'Añadir'} favorito: ${item.title}`} aria-pressed={Boolean(notes[noteKey(item.id)]?.favorite)} onClick={() => toggle(item.id,'favorite')}><Star size={15}/><span>Favorito</span></button><button className={notes[noteKey(item.id)]?.goal ? 'marked' : ''} aria-pressed={Boolean(notes[noteKey(item.id)]?.goal)} onClick={() => toggle(item.id,'goal')}><Trophy size={15}/><span>Objetivo 100 %</span></button></div></article>)}</div>;
  const summary = <div className="stats-grid"><Metric label="Horas en Steam" value={hours(totalMinutes)} unit="h" note="Tiempo visible de la biblioteca" icon={Clock3}/><Metric label="Juegos importados" value={String(library.games.length)} note={`${library.games.filter(item=>item.minutes===0).length} todavía sin jugar`} icon={Gamepad2}/><Metric label="Logros consultados" value={String(unlocked)} note={`${analyzed.length} juegos analizados de ${library.games.length}`} icon={Trophy}/><Metric label="100 % de logros" value={String(complete.length)} note="Solo juegos con logros consultados" icon={Check}/></div>;
  return <><div className="steam-profile-banner panel"><div><p className="eyebrow">BIBLIOTECA REAL DE STEAM</p><h2>{library.profile.name}</h2><p>Importada el {new Date(library.importedAt).toLocaleString('es-ES')} · Datos guardados en este navegador</p></div><button className="secondary-button" onClick={() => navigate('settings')}>Actualizar conexión <ArrowUpRight size={15}/></button></div>{summary}{error && !game && <p className="steam-error" role="alert">{error}</p>}
    {page === 'dashboard' && <><div className="section-heading"><h2>Vuelve a tus mundos</h2><button className="text-button" onClick={() => navigate('library')}>Ver biblioteca <ArrowUpRight size={15}/></button></div>{cards([...library.games].sort((a,b)=>b.recentMinutes-a.recentMinutes || b.minutes-a.minutes).slice(0,3))}<div className="steam-insights panel"><h2>Tu próximo paso</h2><p>Has jugado <strong>{hours(recentMinutes)} h en las últimas dos semanas</strong>, según los datos visibles de Steam. Tienes <strong>{library.games.filter(item=>notes[noteKey(item.id)]?.goal).length} objetivos de logros</strong> guardados.</p><p>Abre un juego y pulsa «Analizar logros». NEXUS señalará los logros pendientes más comunes y los más raros que ya has conseguido.</p></div></>}
    {page === 'library' && <><div className="library-tools"><label className="search-box"><Search size={18}/><input aria-label="Buscar juegos de Steam" placeholder="Buscar en Steam…" value={query} onChange={event=>setQuery(event.target.value)}/></label><select aria-label="Ordenar juegos" className="steam-select" value={sort} onChange={event=>setSort(event.target.value)}><option value="hours">Más horas jugadas</option><option value="recent">Actividad reciente</option><option value="name">Nombre A–Z</option></select></div><div className="filters steam-filters">{['Todos','Sin jugar','Favoritos','Objetivos','Sin analizar','100 % logros'].map(value=><button key={value} className={filter===value?'selected':''} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{value}</button>)}</div><p className="results-count" aria-live="polite">{filtered.length} juegos · {analyzed.length} analizados · Las horas no indican que la historia esté completada</p><div className="batch-tools panel"><div><strong>Consultar logros por lotes</strong><p>Hasta 10 juegos sin analizar del filtro actual, uno a uno. Puedes detener la cola o salir de esta página.</p><p role="status">{batch}</p></div><button className="secondary-button" disabled={busy || !filtered.some(item=>!item.analysis)} onClick={analyzeBatch}>Analizar hasta 10 juegos</button>{busy && batch && <button className="secondary-button" onClick={()=>{stop.current=true;setBatch('Deteniendo después del juego en curso…');}}>Detener cola</button>}</div>{cards(filtered.slice(0,limit))}{filtered.length > limit && <button className="secondary-button load-more" onClick={()=>setLimit(limit+pageSize)}>Mostrar {pageSize} juegos más</button>}{!filtered.length && <div className="empty-state panel"><Search size={30}/><h2>No hay juegos que coincidan</h2><p>Prueba otro nombre o filtro. Para el filtro 100 %, primero analiza los logros.</p></div>}</>}
    {page === 'stats' && <><section className="steam-insights panel"><p className="eyebrow">COLECCIÓN CONSULTADA</p><h2>{unlocked} / {total} logros</h2><p>El resumen cubre {analyzed.length} de {library.games.length} juegos. {library.games.filter(item=>item.analysis && !item.analysis.available).length} no disponibles y {library.games.filter(item=>!item.analysis).length} pendientes de consulta; no se cuentan como cero logros.</p><div className="progress-track"><div style={{width:total?`${unlocked/total*100}%`:'0%'}}/></div></section><section className="panel ranking"><h2>Más horas en Steam</h2>{[...library.games].sort((a,b)=>b.minutes-a.minutes).slice(0,8).map((item,index)=><button key={item.id} onClick={()=>open(item)}><span className="rank">{String(index+1).padStart(2,'0')}</span><Gamepad2 size={20}/><span><strong>{item.title}</strong><small>{item.analysis?.available ? `${item.analysis.percent ?? '—'} % de logros` : item.analysis ? 'Logros no disponibles' : 'Logros pendientes de consulta'}</small></span><b>{hours(item.minutes)} h</b></button>)}</section></>}
    {!library.games.length && <p className="steam-info">Steam ha devuelto una biblioteca pública vacía. No hay juegos que analizar.</p>}
    {game && <dialog className="game-dialog steam-dialog" aria-labelledby="steam-game-title" onCancel={()=>setSelected(null)} onClick={event=>{if(event.target===event.currentTarget)setSelected(null);}}><button className="dialog-close icon-button" aria-label="Cerrar detalles de Steam" onClick={()=>setSelected(null)}><X size={22}/></button><div className={`steam-cover dialog-cover ${covers ? '' : 'no-cover'}`}>{covers && <img src={`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.id}/header.jpg`} alt="" onError={event=>{event.currentTarget.style.display='none';}}/>}</div><div className="dialog-content"><p className="eyebrow">STEAM / DATOS REALES</p><h2 id="steam-game-title">{game.title}</h2><div className="dialog-stats"><span><Clock3 size={18}/><strong>{hours(game.minutes)} h</strong> jugadas</span><span><Clock3 size={18}/><strong>{hours(game.recentMinutes)} h</strong> en 2 semanas</span></div><div className="steam-dialog-actions"><button className="primary-button" disabled={busy} onClick={()=>analyze(game)}>{busy?<LoaderCircle className="spinner" size={17}/>:<Trophy size={17}/>} {busy?'Analizando…':game.analysis?'Actualizar logros':'Analizar logros'}</button><a className="secondary-button" href={`https://store.steampowered.com/app/${game.id}/`} target="_blank" rel="noreferrer">Ver en Steam <ArrowUpRight size={15}/></a></div>{error && <p className="steam-error" role="alert">{error}</p>}{game.analysis && <AchievementList key={game.id} analysis={game.analysis} filter={achievementFilter} setFilter={setAchievementFilter}/>}<p className="steam-key-note">La proporción de logros no mide el progreso de la historia. La rareza indica cuántos jugadores desbloquearon un logro; no garantiza su dificultad.</p></div></dialog>}
  </>;
}
function Metric({label,value,unit,note,icon:Icon}:{label:string;value:string;unit?:string;note:string;icon:typeof Clock3}){return <div className="stat panel"><div className="stat-top"><span>{label}</span><Icon size={18}/></div><div className="stat-value">{value}<small>{unit}</small></div><p>{note}</p></div>;}
function AchievementList({analysis,filter,setFilter}:{analysis:Analysis;filter:string;setFilter:(value:string)=>void}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('default');
  const [limit, setLimit] = useState(50);
  useEffect(()=>setLimit(50),[query,sort,filter,analysis]);
  if(!analysis.available)return <p className="steam-info">{analysis.message}</p>;
  if(!analysis.total)return <p className="steam-info">Steam devuelve una lista vacía: este juego no tiene logros consultables.</p>;
  const common = analysis.items.filter(item=>!item.unlocked && item.globalPercent!==null).sort((a,b)=>(b.globalPercent||0)-(a.globalPercent||0)).slice(0,3);
  const rare = analysis.items.filter(item=>item.unlocked && item.globalPercent!==null).sort((a,b)=>(a.globalPercent||0)-(b.globalPercent||0)).slice(0,1);
  const items = analysis.items.filter(item=>(filter==='Todos'||filter==='Pendientes'&&!item.unlocked||filter==='Conseguidos'&&item.unlocked) && (item.name+' '+item.description).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  if(sort==='rare')items.sort((a,b)=>(a.globalPercent??101)-(b.globalPercent??101));
  if(sort==='common')items.sort((a,b)=>(b.globalPercent??-1)-(a.globalPercent??-1));
  if(sort==='recent')items.sort((a,b)=>(b.unlockedAt??0)-(a.unlockedAt??0));
  return <div className="achievement-analysis"><div className="progress-label"><span>{analysis.unlocked} de {analysis.total} logros</span><strong>{analysis.percent} %</strong></div><div className="progress-track"><div style={{width:`${analysis.percent}%`}}/></div>{common.length>0 && <div className="steam-insights"><h3>Pendientes más comunes</h3><p>{common.map(item=>item.name).join(' · ')}</p><small>Según el porcentaje global de desbloqueo. No es una estimación de dificultad.</small></div>}{rare.length>0 && <p className="rare-achievement"><Star size={16}/> Tu logro más raro: <strong>{rare[0].name}</strong> · {rare[0].globalPercent?.toLocaleString('es-ES',{maximumFractionDigits:1})} %</p>}<div className="filters">{['Todos','Pendientes','Conseguidos'].map(value=><button key={value} className={filter===value?'selected':''} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{value}</button>)}</div><div className="achievement-tools"><label className="search-box"><Search size={16}/><input aria-label="Buscar logros" placeholder="Buscar logro o descripción…" value={query} onChange={event=>setQuery(event.target.value)}/></label><select className="steam-select" aria-label="Ordenar logros" value={sort} onChange={event=>setSort(event.target.value)}><option value="default">Orden de Steam</option><option value="rare">Más raros primero</option><option value="common">Más comunes primero</option><option value="recent">Conseguidos recientemente</option></select></div><p className="results-count">{items.length} logros encontrados{analysis.checkedAt ? ' · Consultados el '+new Date(analysis.checkedAt).toLocaleString('es-ES') : ''}</p><ul className="achievement-list">{items.slice(0,limit).map(item=><li key={item.id} className={item.unlocked?'unlocked':''}><span className="achievement-state">{item.unlocked?<Check size={16}/>:<Trophy size={16}/>}</span><div><strong>{item.name}</strong><p>{item.description}</p><small>{item.unlocked?'Conseguido':'Pendiente'}{item.unlockedAt?` · ${new Date(item.unlockedAt*1000).toLocaleDateString('es-ES')}`:''}{item.globalPercent!==null?` · ${item.globalPercent.toLocaleString('es-ES',{maximumFractionDigits:1})} % global`:''}</small></div></li>)}</ul>{items.length>limit && <button className="secondary-button" onClick={()=>setLimit(limit+50)}>Mostrar 50 logros más</button>}{!items.length && <p className="steam-info">No hay logros en este filtro.</p>}</div>;
}


import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Database,
  Gamepad2,
  Gift,
  Heart,
  MessageCircle,
  Radio,
  Send,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { AppProject, LogicFlow } from '../types/studio';
import { STUDIO_ASSETS } from '../data/presets';
import { PWAInstallButton, OfflineIndicator } from './PWAInstallButton';

interface StandaloneAppRunnerProps {
  appId: string;
  initialProject: AppProject | null;
  onExitToStudio: () => void;
}

interface ChatItem {
  id: string;
  user: string;
  text: string;
}

export const StandaloneAppRunner: React.FC<StandaloneAppRunnerProps> = ({
  appId,
  initialProject,
  onExitToStudio,
}) => {
  const [project, setProject] = useState<AppProject | null>(initialProject);
  const [loading, setLoading] = useState(!initialProject);
  const [error, setError] = useState<string | null>(null);

  const [clipIndex, setClipIndex] = useState(0);
  const [likedClipIds, setLikedClipIds] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([
    { id: 'm1', user: '@diego_pro', text: 'Corriendo increíble en Android!' },
    { id: 'm2', user: '@sofia_gg', text: 'Saludos en el directo!' },
  ]);
  const [liveScore, setLiveScore] = useState(1250);
  const [floatingGift, setFloatingGift] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pkLeft, setPkLeft] = useState(640);
  const [pkRight] = useState(520);

  // Dynamically bind manifest & title to this specific app so Android installs it with its own name
  useEffect(() => {
    const manifestHref = `/api/pwa/manifest/${encodeURIComponent(appId)}.json`;
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    link.href = manifestHref;

    if (project?.name) {
      document.title = project.name;
    }
  }, [appId, project?.name]);

  // Fetch published app from server if not passed from local storage
  useEffect(() => {
    if (initialProject) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/apps/${encodeURIComponent(appId)}`);
        if (!res.ok) {
          throw new Error('No se encontró esta aplicación publicada.');
        }
        const data = await res.json();
        if (active && data.project) {
          setProject(data.project as AppProject);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error al cargar la app.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [appId, initialProject]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
  };

  const triggerGift = (name: string, coins: number) => {
    setFloatingGift(`${name} (+${coins})`);
    setLiveScore((s) => s + coins);
    setPkLeft((v) => v + coins);
    setChatMessages((prev) => [
      ...prev.slice(-8),
      { id: `g_${Date.now()}`, user: '@tú', text: `Envió regalo: ${name}` },
    ]);
    setTimeout(() => setFloatingGift(null), 2000);
  };

  const executeFlow = (flow: LogicFlow) => {
    if (!project || !flow.enabled) return;
    flow.actions.forEach((action) => {
      switch (action.type) {
        case 'navigate_screen':
          if (action.targetScreenId) {
            setProject((prev) =>
              prev ? { ...prev, activeScreenId: action.targetScreenId! } : prev
            );
          }
          break;
        case 'toggle_live_broadcast':
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  liveConfig: {
                    ...prev.liveConfig,
                    isBroadcasting: !prev.liveConfig.isBroadcasting,
                  },
                }
              : prev
          );
          if (action.message) showToast(action.message);
          break;
        case 'send_gift_effect':
          triggerGift(action.giftName || 'Corona', 100);
          break;
        case 'insert_db_row':
          if (action.tableId) {
            setProject((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                databaseTables: prev.databaseTables.map((t) => {
                  if (t.id !== action.tableId) return t;
                  const values: Record<string, string | number | boolean> = {};
                  t.columns.forEach((col, idx) => {
                    if (col.type === 'numero') values[col.name] = liveScore;
                    else if (col.type === 'booleano') values[col.name] = true;
                    else values[col.name] = idx === 0 ? action.message || 'Nuevo registro' : 'En vivo';
                  });
                  return { ...t, rows: [{ id: `r_${Date.now()}`, values }, ...t.rows] };
                }),
              };
            });
          }
          break;
        case 'increment_metric':
          setLiveScore((s) => s + (action.delta ?? 100));
          break;
        case 'call_ndk_native':
          showToast(`Acción nativa ejecutada: ${action.ndkFunction || 'NDK'}`);
          break;
        case 'show_toast':
          if (action.message) showToast(action.message);
          break;
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090D14] text-slate-200 flex items-center justify-center p-6 text-sm">
        Iniciando aplicación Android...
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-[#090D14] text-slate-200 flex flex-col items-center justify-center p-6 text-center gap-4">
        <p className="text-sm text-slate-300">
          {error || 'No se pudo cargar esta aplicación.'}
        </p>
        <button
          type="button"
          onClick={onExitToStudio}
          className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg"
        >
          Volver a AndroForge Studio
        </button>
      </div>
    );
  }

  const activeScreen =
    project.screens.find((s) => s.id === project.activeScreenId) || project.screens[0];
  const clips = project.liveConfig.clips;
  const currentClip = clips.length > 0 ? clips[clipIndex % clips.length] : null;
  const isLight = activeScreen?.backgroundStyle === 'light';
  const pkPercent = Math.round((pkLeft / (pkLeft + pkRight)) * 100);

  return (
    <div
      className={`min-h-screen flex flex-col max-w-md mx-auto relative ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#070B12] text-slate-100'
      }`}
    >
      {/* Top compact app bar with direct Install button (auto-hides once installed) */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800/80 bg-[#0B1019] text-slate-100 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExitToStudio}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg shrink-0"
            title="Volver al editor"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold truncate">{project.name}</span>
        </div>
        <PWAInstallButton label="Instalar" appTitle={project.name} compact />
      </header>

      {floatingGift && (
        <div className="fixed inset-x-0 bottom-24 z-40 flex justify-center pointer-events-none">
          <div className="animate-float-gift px-4 py-2 rounded-xl bg-black/85 border border-amber-400/50 text-amber-300 text-xs font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            {floatingGift}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-4 bottom-20 z-40 flex justify-center pointer-events-none">
          <div className="px-4 py-2 rounded-lg bg-slate-900/95 border border-emerald-500/40 text-emerald-200 text-xs font-medium shadow-xl">
            {toast}
          </div>
        </div>
      )}

      {/* Main App Content */}
      <main className="flex-1 overflow-y-auto pb-16">
        {activeScreen?.widgets
          .filter((w) => w.visible)
          .map((widget) => {
            switch (widget.type) {
              case 'tik_feed':
                return currentClip ? (
                  <div
                    key={widget.id}
                    className="relative min-h-[78vh] bg-black flex flex-col justify-between overflow-hidden"
                  >
                    <img
                      src={currentClip.imageUrl}
                      alt={currentClip.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40" />

                    <div className="relative z-10 flex items-center justify-between px-4 pt-4">
                      <span className="text-xs font-semibold text-white">
                        {widget.title || 'Para ti'}
                      </span>
                      {currentClip.isLive && project.liveConfig.isBroadcasting && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold">
                          <Radio className="w-3 h-3" />
                          EN VIVO · {currentClip.viewers.toLocaleString()}
                        </span>
                      )}
                    </div>

                    <div className="relative z-10 flex items-end justify-between px-4 pb-5 gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">
                          {currentClip.creator} · {currentClip.handle}
                        </div>
                        <p className="text-xs text-slate-100 mt-1 leading-snug">
                          {currentClip.title}
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-3.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setLikedClipIds((p) => ({
                              ...p,
                              [currentClip.id]: !p[currentClip.id],
                            }))
                          }
                          className="flex flex-col items-center text-white"
                        >
                          <Heart
                            className={`w-6 h-6 ${
                              likedClipIds[currentClip.id]
                                ? 'fill-rose-500 text-rose-500'
                                : ''
                            }`}
                          />
                          <span className="text-[11px] font-mono tabular-nums">
                            {(
                              currentClip.likes + (likedClipIds[currentClip.id] ? 1 : 0)
                            ).toLocaleString()}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerGift('Estrella', 25)}
                          className="flex flex-col items-center text-amber-300"
                        >
                          <Gift className="w-6 h-6" />
                          <span className="text-[10px]">Regalar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setClipIndex((i) => (i + 1) % clips.length)}
                          className="flex flex-col items-center text-white"
                        >
                          <MessageCircle className="w-6 h-6" />
                          <span className="text-[11px] font-mono tabular-nums">
                            {currentClip.comments}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setClipIndex((i) => (i + 1) % clips.length)}
                          className="flex flex-col items-center text-white"
                        >
                          <Share2 className="w-5 h-5" />
                        </button>
                        {clips.length > 1 && (
                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setClipIndex((i) => (i - 1 + clips.length) % clips.length)
                              }
                              className="p-1.5 rounded-full bg-black/60 text-white"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setClipIndex((i) => (i + 1) % clips.length)}
                              className="p-1.5 rounded-full bg-black/60 text-white"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : null;

              case 'live_stage':
                return (
                  <div key={widget.id} className="bg-black">
                    <div className="relative h-64 overflow-hidden">
                      <img
                        src={widget.imageUrl || STUDIO_ASSETS.gamingArena}
                        alt={widget.title || 'Directo'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/50" />
                      <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {project.liveConfig.isBroadcasting && (
                            <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold">
                              EN VIVO
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-black/60 text-white text-[11px] font-mono flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            3,420
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-black/60 text-emerald-300 text-[11px] font-mono">
                          {project.liveConfig.resolution}
                        </span>
                      </div>
                      <div className="absolute bottom-3 inset-x-3 flex items-end justify-between">
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {project.liveConfig.streamTitle}
                          </div>
                          <div className="text-xs text-slate-300">
                            {project.liveConfig.activeGameTitle}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-emerald-300 text-sm font-bold">
                          {liveScore.toLocaleString()}
                        </div>
                      </div>
                    </div>
                    {project.liveConfig.enablePkSplit && (
                      <div className="px-4 py-2 bg-[#0B101A]">
                        <div className="flex justify-between text-xs font-mono tabular-nums mb-1">
                          <span className="text-emerald-300">Tú · {pkLeft}</span>
                          <span className="text-rose-300">Rival · {pkRight}</span>
                        </div>
                        <div className="h-2 bg-rose-600/70 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${pkPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );

              case 'game_hud':
                return (
                  <div
                    key={widget.id}
                    className="px-4 py-3 bg-[#0A0F1A] border-y border-slate-800 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      {['◄', '▲', '▼', '►'].map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => {
                            setLiveScore((s) => s + 25);
                            showToast(`Control ${dir}`);
                          }}
                          className="w-9 h-9 rounded-lg bg-[#141D2E] border border-slate-700 text-sm font-bold text-slate-100"
                        >
                          {dir}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-slate-500" />
                      <button
                        type="button"
                        onClick={() => {
                          setLiveScore((s) => s + 100);
                          showToast('Acción A (+100)');
                        }}
                        className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold text-sm"
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLiveScore((s) => s + 250);
                          showToast('Turbo (+250)');
                        }}
                        className="w-10 h-10 rounded-full bg-amber-600 text-white font-bold text-sm"
                      >
                        B
                      </button>
                    </div>
                  </div>
                );

              case 'live_chat':
                return (
                  <div key={widget.id} className="px-4 py-3 space-y-2">
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {chatMessages.map((m) => (
                        <div key={m.id} className="text-xs">
                          <span className="font-semibold text-emerald-400 mr-1.5">
                            {m.user}
                          </span>
                          <span className="text-slate-200">{m.text}</span>
                        </div>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!chatInput.trim()) return;
                        setChatMessages((p) => [
                          ...p.slice(-10),
                          { id: `c_${Date.now()}`, user: '@tú', text: chatInput.trim() },
                        ]);
                        setChatInput('');
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Escribe un mensaje..."
                        className="flex-1 px-3 py-2 text-xs bg-[#131C2D] border border-slate-800 rounded-lg text-slate-100"
                      />
                      <button
                        type="submit"
                        className="p-2 bg-emerald-600 text-white rounded-lg"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                );

              case 'gift_bar':
                return (
                  <div
                    key={widget.id}
                    className="px-4 py-2.5 border-t border-slate-800 flex items-center gap-2 overflow-x-auto"
                  >
                    {project.liveConfig.gifts.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => triggerGift(g.name, g.coins)}
                        className="px-3 py-2 rounded-lg bg-[#141E30] border border-slate-800 text-left shrink-0"
                      >
                        <div className="text-xs font-semibold text-slate-100">{g.name}</div>
                        <div className="text-[10px] font-mono tabular-nums text-amber-300">
                          {g.coins} monedas
                        </div>
                      </button>
                    ))}
                  </div>
                );

              case 'db_list': {
                const table =
                  project.databaseTables.find((t) => t.id === widget.boundTableId) ||
                  project.databaseTables[0];
                return (
                  <div key={widget.id} className="px-4 pt-4">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-emerald-400" />
                        {widget.title || table?.name}
                      </span>
                      <span className="font-mono text-slate-400">
                        {table?.rows.length || 0} filas
                      </span>
                    </div>
                    <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
                      {table?.rows.map((row) => {
                        const c0 = table.columns[0]?.name;
                        const c1 = table.columns[1]?.name;
                        const c2 = table.columns[2]?.name;
                        return (
                          <div
                            key={row.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-100 truncate">
                                {String(row.values[c0] ?? '')}
                              </div>
                              {c1 && (
                                <div className="text-[11px] text-slate-400 truncate">
                                  {String(row.values[c1] ?? '')}
                                </div>
                              )}
                            </div>
                            {c2 && (
                              <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                                {String(row.values[c2] ?? '')}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              case 'button': {
                const linkedFlow = project.logicFlows.find(
                  (f) => f.id === widget.actionFlowId
                );
                return (
                  <div key={widget.id} className="px-4 pt-4">
                    <button
                      type="button"
                      onClick={() => linkedFlow && executeFlow(linkedFlow)}
                      className="w-full py-3 px-4 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      {widget.title || widget.label}
                    </button>
                  </div>
                );
              }

              case 'hero_banner':
                return (
                  <div key={widget.id} className="px-4 pt-4">
                    <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#111827]">
                      {widget.imageUrl && (
                        <img
                          src={widget.imageUrl}
                          alt={widget.title || 'Banner'}
                          referrerPolicy="no-referrer"
                          className="w-full h-40 object-cover"
                        />
                      )}
                      <div className="p-3.5">
                        <div className="text-sm font-semibold text-white">{widget.title}</div>
                        {widget.subtitle && (
                          <div className="text-xs text-slate-400 mt-0.5">
                            {widget.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );

              case 'metrics_row':
                return (
                  <div key={widget.id} className="px-4 pt-4">
                    <div className="grid grid-cols-3 divide-x divide-slate-800 rounded-xl border border-slate-800 bg-[#111827] py-3 text-center">
                      <div>
                        <div className="text-sm font-mono font-bold tabular-nums text-emerald-400">
                          {project.databaseTables.reduce((s, t) => s + t.rows.length, 0)}
                        </div>
                        <div className="text-[11px] text-slate-400">Registros</div>
                      </div>
                      <div>
                        <div className="text-sm font-mono font-bold tabular-nums text-white">
                          {liveScore}
                        </div>
                        <div className="text-[11px] text-slate-400">Puntos</div>
                      </div>
                      <div>
                        <div className="text-sm font-mono font-bold tabular-nums text-amber-300">
                          {project.logicFlows.length}
                        </div>
                        <div className="text-[11px] text-slate-400">Flujos</div>
                      </div>
                    </div>
                  </div>
                );

              default:
                return (
                  <div key={widget.id} className="px-4 pt-4">
                    <h2 className="text-base font-bold">{widget.title}</h2>
                    {widget.subtitle && (
                      <p className="text-xs text-slate-400 mt-1">{widget.subtitle}</p>
                    )}
                  </div>
                );
            }
          })}
      </main>

      {/* Bottom Native-Style Navigation */}
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto grid grid-flow-col auto-cols-fr border-t border-slate-800 bg-[#090D14] px-2 py-2.5 z-30">
        {project.screens.map((scr) => {
          const active = scr.id === activeScreen?.id;
          return (
            <button
              key={scr.id}
              type="button"
              onClick={() => setProject((p) => (p ? { ...p, activeScreenId: scr.id } : p))}
              className={`py-1.5 px-2 text-xs font-medium truncate rounded-lg ${
                active ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400'
              }`}
            >
              {scr.name}
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
};

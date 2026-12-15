import React, { useState } from 'react';
import {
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
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { AppProject, LogicFlow } from '../types/studio';
import { STUDIO_ASSETS } from '../data/presets';

interface AndroidPreviewProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
  onExecuteFlow: (flow: LogicFlow) => void;
  toastMessage: string | null;
  liveScore: number;
  floatingGift: string | null;
  onSendGift: (giftName: string, coins: number) => void;
  onGamepadAction: (buttonLabel: string) => void;
}

interface ChatItem {
  id: string;
  user: string;
  text: string;
}

export const AndroidPreview: React.FC<AndroidPreviewProps> = ({
  project,
  onUpdateProject,
  onExecuteFlow,
  toastMessage,
  liveScore,
  floatingGift,
  onSendGift,
  onGamepadAction,
}) => {
  const [clipIndex, setClipIndex] = useState(0);
  const [likedClipIds, setLikedClipIds] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([
    { id: 'm1', user: '@diego_pro', text: 'Increíble fluidez a 60fps con NDK!' },
    { id: 'm2', user: '@sofia_gg', text: 'Manda saludo en el directo' },
    { id: 'm3', user: '@mateo99', text: 'Activa el turbo en la curva!' },
  ]);
  const [activePadKey, setActivePadKey] = useState<string | null>(null);
  const [pkLeftVotes, setPkLeftVotes] = useState(640);
  const [pkRightVotes, setPkRightVotes] = useState(520);

  const activeScreen =
    project.screens.find((s) => s.id === project.activeScreenId) ||
    project.screens[0];

  const clips = project.liveConfig.clips;
  const safeClipIndex = clips.length > 0 ? clipIndex % clips.length : 0;
  const currentClip = clips[safeClipIndex];

  const handleToggleLike = (clipId: string) => {
    const alreadyLiked = Boolean(likedClipIds[clipId]);
    setLikedClipIds((prev) => ({ ...prev, [clipId]: !alreadyLiked }));
    onUpdateProject((prev) => ({
      ...prev,
      liveConfig: {
        ...prev.liveConfig,
        clips: prev.liveConfig.clips.map((c) =>
          c.id === clipId
            ? { ...c, likes: c.likes + (alreadyLiked ? -1 : 1) }
            : c
        ),
      },
    }));
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setChatMessages((prev) => [
      ...prev.slice(-8),
      { id: `m_${Date.now()}`, user: '@tú', text: chatInput.trim() },
    ]);
    setChatInput('');
  };

  const handlePadPress = (btn: string) => {
    setActivePadKey(btn);
    onGamepadAction(btn);
    setTimeout(() => setActivePadKey(null), 180);
  };

  const handleGiftTap = (name: string, coins: number) => {
    onSendGift(name, coins);
    if (project.liveConfig.enablePkSplit) {
      setPkLeftVotes((v) => v + coins);
    }
    setChatMessages((prev) => [
      ...prev.slice(-8),
      { id: `g_${Date.now()}`, user: '@tú', text: `Envió regalo: ${name} (+${coins})` },
    ]);
  };

  const bgClass =
    activeScreen?.backgroundStyle === 'light'
      ? 'bg-slate-50 text-slate-900'
      : activeScreen?.backgroundStyle === 'midnight'
        ? 'bg-[#05070C] text-slate-100'
        : 'bg-[#0F172A] text-slate-100';

  const isLight = activeScreen?.backgroundStyle === 'light';
  const totalPk = pkLeftVotes + pkRightVotes;
  const pkPercent = totalPk > 0 ? Math.round((pkLeftVotes / totalPk) * 100) : 50;

  return (
    <aside className="flex flex-col items-center justify-between h-full px-5 py-5 bg-[#0C111B] border-l border-slate-800/80 overflow-y-auto">
      {/* Top Preview Label */}
      <div className="w-full max-w-[330px] flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold text-slate-200">
            Vista Previa Android
          </span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-400">
          API {project.sdkConfig.compileSdk} · {project.ndkConfig.enabled ? 'NDK' : 'SDK'}
        </span>
      </div>

      {/* Physical Android Handset Frame */}
      <div className="relative w-[320px] h-[640px] rounded-[38px] bg-[#06080D] p-[10px] border-[3px] border-slate-700/80 shadow-2xl flex flex-col shrink-0">
        {/* Camera Punch-Hole & Android Status Bar */}
        <div
          className={`flex flex-col flex-1 rounded-[28px] overflow-hidden relative ${bgClass}`}
        >
          <div className="flex items-center justify-between px-5 pt-2.5 pb-2 text-[10px] font-mono tabular-nums bg-black/35 text-slate-200 z-20 shrink-0">
            <span>14:52</span>
            <div className="w-3 h-3 rounded-full bg-black border border-slate-800" />
            <span>5G · 94%</span>
          </div>

          {/* Floating Gift Effect */}
          {floatingGift && (
            <div className="absolute inset-x-0 bottom-28 z-30 flex justify-center pointer-events-none">
              <div className="animate-float-gift px-4 py-2 rounded-xl bg-black/80 border border-amber-400/50 text-amber-300 text-xs font-semibold flex items-center gap-2 shadow-lg">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Regalo enviado: {floatingGift}
              </div>
            </div>
          )}

          {/* Android Toast Notification */}
          {toastMessage && (
            <div className="absolute inset-x-4 bottom-16 z-30 flex justify-center pointer-events-none">
              <div className="px-3.5 py-2 rounded-lg bg-slate-900/95 border border-emerald-500/40 text-emerald-200 text-[11px] font-medium text-center shadow-xl">
                {toastMessage}
              </div>
            </div>
          )}

          {/* Screen Body */}
          <div className="flex-1 overflow-y-auto relative">
            {activeScreen?.widgets.filter((w) => w.visible).length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                <p className="font-medium text-slate-200">Pantalla en blanco</p>
                <p className="mt-1">
                  Agrega componentes en «Diseño UI» para construir tu aplicación en vivo.
                </p>
              </div>
            ) : (
              <div className="flex flex-col min-h-full">
                {activeScreen?.widgets
                  .filter((w) => w.visible)
                  .map((widget) => {
                    switch (widget.type) {
                      case 'tik_feed':
                        return (
                          <div
                            key={widget.id}
                            className="relative flex-1 min-h-[505px] bg-black overflow-hidden flex flex-col justify-between"
                          >
                            {currentClip ? (
                              <>
                                <img
                                  src={currentClip.imageUrl}
                                  alt={currentClip.title}
                                  referrerPolicy="no-referrer"
                                  className="absolute inset-0 w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40" />

                                {/* Top Overlay */}
                                <div className="relative z-10 flex items-center justify-between px-3.5 pt-3">
                                  <span className="text-xs font-semibold text-white">
                                    {widget.title || 'Para ti · En Vivo'}
                                  </span>
                                  {currentClip.isLive && project.liveConfig.isBroadcasting && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const liveScr = project.screens.find((s) =>
                                          s.widgets.some((w) => w.type === 'live_stage')
                                        );
                                        if (liveScr) {
                                          onUpdateProject((prev) => ({
                                            ...prev,
                                            activeScreenId: liveScr.id,
                                          }));
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-semibold"
                                    >
                                      <Radio className="w-3 h-3" />
                                      EN VIVO · {currentClip.viewers.toLocaleString()}
                                    </button>
                                  )}
                                </div>

                                {/* Right Action Rail */}
                                <div className="relative z-10 flex items-end justify-between px-3.5 pb-4 mt-auto gap-2">
                                  <div className="min-w-0 pr-2">
                                    <div className="flex items-center gap-2 mb-1.5">
                                      <img
                                        src={currentClip.avatarUrl}
                                        alt={currentClip.creator}
                                        referrerPolicy="no-referrer"
                                        className="w-7 h-7 rounded-full object-cover border border-white/40"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold text-white truncate">
                                          {currentClip.creator}
                                        </div>
                                        <div className="text-[10px] text-slate-300">
                                          {currentClip.handle} · {currentClip.gameOrCategory}
                                        </div>
                                      </div>
                                    </div>
                                    <p className="text-[11px] text-slate-100 leading-snug line-clamp-2">
                                      {currentClip.title}
                                    </p>
                                  </div>

                                  <div className="flex flex-col items-center gap-3 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleLike(currentClip.id)}
                                      className="flex flex-col items-center gap-0.5 text-white"
                                    >
                                      <Heart
                                        className={`w-6 h-6 ${
                                          likedClipIds[currentClip.id]
                                            ? 'fill-rose-500 text-rose-500'
                                            : 'text-white'
                                        }`}
                                      />
                                      <span className="text-[10px] font-mono tabular-nums">
                                        {currentClip.likes.toLocaleString()}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleGiftTap(
                                          project.liveConfig.gifts[0]?.name || 'Estrella',
                                          project.liveConfig.gifts[0]?.coins || 25
                                        )
                                      }
                                      className="flex flex-col items-center gap-0.5 text-amber-300"
                                    >
                                      <Gift className="w-5 h-5" />
                                      <span className="text-[10px]">Regalar</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setChatMessages((prev) => [
                                          ...prev.slice(-6),
                                          {
                                            id: `c_${Date.now()}`,
                                            user: '@tú',
                                            text: `Comentó en ${currentClip.handle}`,
                                          },
                                        ])
                                      }
                                      className="flex flex-col items-center gap-0.5 text-white"
                                    >
                                      <MessageCircle className="w-5 h-5" />
                                      <span className="text-[10px] font-mono tabular-nums">
                                        {currentClip.comments}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setClipIndex((i) => (i + 1) % clips.length)
                                      }
                                      className="flex flex-col items-center gap-0.5 text-white"
                                      title="Siguiente video"
                                    >
                                      <Share2 className="w-5 h-5" />
                                      <span className="text-[10px] font-mono tabular-nums">
                                        {currentClip.shares}
                                      </span>
                                    </button>

                                    {clips.length > 1 && (
                                      <div className="flex flex-col gap-1 pt-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setClipIndex(
                                              (i) => (i - 1 + clips.length) % clips.length
                                            )
                                          }
                                          className="p-1 rounded-full bg-black/60 text-white hover:bg-black/80"
                                          title="Clip anterior"
                                        >
                                          <ChevronUp className="w-4 h-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setClipIndex((i) => (i + 1) % clips.length)
                                          }
                                          className="p-1 rounded-full bg-black/60 text-white hover:bg-black/80"
                                          title="Siguiente clip"
                                        >
                                          <ChevronDown className="w-4 h-4" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </>
                            ) : null}
                          </div>
                        );

                      case 'live_stage':
                        return (
                          <div key={widget.id} className="relative bg-black">
                            <div className="relative h-56 overflow-hidden">
                              {project.liveConfig.enablePkSplit ? (
                                <div className="grid grid-cols-2 h-full">
                                  <img
                                    src={STUDIO_ASSETS.gamingArena}
                                    alt="Streamer A"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                  <img
                                    src={STUDIO_ASSETS.creatorMusic}
                                    alt="Streamer B"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover border-l border-white/20"
                                  />
                                </div>
                              ) : (
                                <img
                                  src={widget.imageUrl || STUDIO_ASSETS.gamingArena}
                                  alt={widget.title || 'Live Stage'}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/50" />

                              {/* Live Header Info */}
                              <div className="absolute top-2.5 inset-x-3 flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  {project.liveConfig.isBroadcasting && (
                                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold">
                                      EN VIVO
                                    </span>
                                  )}
                                  <span className="text-[10px] font-mono tabular-nums text-white bg-black/60 px-2 py-0.5 rounded flex items-center gap-1">
                                    <Users className="w-3 h-3" />
                                    3,420
                                  </span>
                                </div>
                                <span className="text-[10px] font-mono text-emerald-300 bg-black/60 px-2 py-0.5 rounded">
                                  {project.liveConfig.resolution}
                                </span>
                              </div>

                              {/* Optional FaceCam PiP */}
                              {project.liveConfig.enableFaceCamOverlay && (
                                <div className="absolute top-11 right-3 w-14 h-16 rounded-lg overflow-hidden border border-white/40 shadow-lg bg-slate-900">
                                  <img
                                    src={STUDIO_ASSETS.avatarAlex}
                                    alt="FaceCam"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              )}

                              {/* Bottom Title & Score */}
                              <div className="absolute bottom-2.5 inset-x-3 flex items-end justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {project.liveConfig.streamTitle}
                                  </div>
                                  <div className="text-[10px] text-slate-300 truncate">
                                    {project.liveConfig.activeGameTitle} · {project.liveConfig.protocol}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[10px] text-slate-300">Puntaje</div>
                                  <div className="text-xs font-mono font-bold tabular-nums text-emerald-300">
                                    {liveScore.toLocaleString()}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* PK Battle Progress Bar */}
                            {project.liveConfig.enablePkSplit && (
                              <div className="px-3 py-2 bg-[#0B101A] border-t border-slate-800">
                                <div className="flex justify-between text-[10px] font-mono tabular-nums mb-1">
                                  <span className="text-emerald-300">
                                    Tú · {pkLeftVotes}
                                  </span>
                                  <span className="text-rose-300">
                                    Rival PK · {pkRightVotes}
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-rose-600/70 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{ width: `${pkPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );

                      case 'game_hud':
                        if (!project.liveConfig.enableGameHud) return null;
                        return (
                          <div
                            key={widget.id}
                            className="px-3.5 py-2.5 bg-[#0A0F1A] border-y border-slate-800/80 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-1.5">
                              {['◄', '▲', '▼', '►'].map((dir) => (
                                <button
                                  key={dir}
                                  type="button"
                                  onClick={() => handlePadPress(`Dir ${dir}`)}
                                  className={`w-7 h-7 rounded-md text-xs font-bold border transition-colors ${
                                    activePadKey === `Dir ${dir}`
                                      ? 'bg-emerald-500 text-white border-emerald-400'
                                      : 'bg-[#141D2E] text-slate-200 border-slate-700 hover:border-emerald-500/50'
                                  }`}
                                >
                                  {dir}
                                </button>
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Gamepad2 className="w-3.5 h-3.5 text-slate-500 mr-1" />
                              {[
                                { id: 'A', label: 'A', cls: 'bg-emerald-600' },
                                { id: 'TURBO', label: 'B', cls: 'bg-amber-600' },
                              ].map((btn) => (
                                <button
                                  key={btn.id}
                                  type="button"
                                  onClick={() => handlePadPress(btn.id)}
                                  className={`w-8 h-8 rounded-full text-xs font-bold text-white transition-transform active:scale-95 ${btn.cls}`}
                                >
                                  {btn.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );

                      case 'live_chat':
                        if (!project.liveConfig.enableLiveChat) return null;
                        return (
                          <div key={widget.id} className="px-3.5 py-2.5 space-y-2">
                            <div className="space-y-1 max-h-24 overflow-y-auto">
                              {chatMessages.map((msg) => (
                                <div key={msg.id} className="text-[11px] leading-snug">
                                  <span className="font-semibold text-emerald-400 mr-1.5">
                                    {msg.user}
                                  </span>
                                  <span className="text-slate-200">{msg.text}</span>
                                </div>
                              ))}
                            </div>
                            <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Escribe en el directo..."
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-[#131C2D] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                              />
                              <button
                                type="submit"
                                className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shrink-0"
                                title="Enviar mensaje"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          </div>
                        );

                      case 'gift_bar':
                        if (!project.liveConfig.enableGifts) return null;
                        return (
                          <div
                            key={widget.id}
                            className="px-3.5 py-2 border-t border-slate-800/70 bg-[#0B101A]"
                          >
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                              {project.liveConfig.gifts.map((gift) => (
                                <button
                                  key={gift.id}
                                  type="button"
                                  onClick={() => handleGiftTap(gift.name, gift.coins)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#141E30] hover:bg-[#1C2A42] border border-slate-800 text-left shrink-0 transition-colors"
                                >
                                  <div className="text-[10px] font-semibold text-slate-100">
                                    {gift.name}
                                  </div>
                                  <div className="text-[9px] font-mono tabular-nums text-amber-300">
                                    {gift.coins} m
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        );

                      case 'header':
                        return (
                          <div
                            key={widget.id}
                            className={`px-4 pt-4 pb-3 border-b ${
                              isLight ? 'border-slate-200' : 'border-slate-800/80'
                            }`}
                          >
                            <h3 className="text-sm font-bold">{widget.title}</h3>
                            {widget.subtitle && (
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  isLight ? 'text-slate-600' : 'text-slate-400'
                                }`}
                              >
                                {widget.subtitle}
                              </p>
                            )}
                          </div>
                        );

                      case 'hero_banner':
                        return (
                          <div key={widget.id} className="px-4 pt-3">
                            <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#111827]">
                              {widget.imageUrl && (
                                <img
                                  src={widget.imageUrl}
                                  alt={widget.title || 'Banner'}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-32 object-cover"
                                />
                              )}
                              <div className="p-3">
                                <div className="text-xs font-semibold text-white">
                                  {widget.title}
                                </div>
                                {widget.subtitle && (
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    {widget.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );

                      case 'metrics_row':
                        return (
                          <div key={widget.id} className="px-4 pt-3">
                            <div className="grid grid-cols-3 divide-x divide-slate-800 rounded-xl border border-slate-800 bg-[#111827] py-2.5 text-center">
                              <div>
                                <div className="text-xs font-mono font-bold tabular-nums text-emerald-400">
                                  {project.databaseTables.reduce(
                                    (sum, t) => sum + t.rows.length,
                                    0
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400">Registros</div>
                              </div>
                              <div>
                                <div className="text-xs font-mono font-bold tabular-nums text-slate-100">
                                  {liveScore}
                                </div>
                                <div className="text-[10px] text-slate-400">Puntos</div>
                              </div>
                              <div>
                                <div className="text-xs font-mono font-bold tabular-nums text-amber-300">
                                  {project.logicFlows.length}
                                </div>
                                <div className="text-[10px] text-slate-400">Flujos</div>
                              </div>
                            </div>
                          </div>
                        );

                      case 'db_list': {
                        const table =
                          project.databaseTables.find((t) => t.id === widget.boundTableId) ||
                          project.databaseTables[0];
                        return (
                          <div key={widget.id} className="px-4 pt-3">
                            <div className="flex items-center justify-between text-[11px] mb-2">
                              <span className="font-semibold flex items-center gap-1.5">
                                <Database className="w-3.5 h-3.5 text-emerald-400" />
                                {widget.title || table?.name}
                              </span>
                              <span className="font-mono text-slate-400 tabular-nums">
                                {table?.rows.length || 0} filas
                              </span>
                            </div>
                            <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
                              {table?.rows.slice(0, 5).map((row) => {
                                const firstCol = table.columns[0]?.name;
                                const secondCol = table.columns[1]?.name;
                                const thirdCol = table.columns[2]?.name;
                                return (
                                  <div
                                    key={row.id}
                                    className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-medium text-slate-100 truncate">
                                        {String(row.values[firstCol] ?? '')}
                                      </div>
                                      {secondCol && (
                                        <div className="text-[10px] text-slate-400 truncate">
                                          {String(row.values[secondCol] ?? '')}
                                        </div>
                                      )}
                                    </div>
                                    {thirdCol && (
                                      <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                                        {typeof row.values[thirdCol] === 'number'
                                          ? Number(row.values[thirdCol]).toLocaleString()
                                          : String(row.values[thirdCol] ?? '')}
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
                        const btnStyle =
                          widget.variant === 'outline'
                            ? 'border border-emerald-500 text-emerald-300 bg-transparent'
                            : widget.variant === 'secondary'
                              ? 'bg-slate-800 text-slate-100'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white';
                        return (
                          <div key={widget.id} className="px-4 pt-3 pb-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (linkedFlow) {
                                  onExecuteFlow(linkedFlow);
                                }
                              }}
                              className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors ${btnStyle}`}
                            >
                              {widget.title || widget.label}
                            </button>
                          </div>
                        );
                      }

                      case 'input_field':
                        return (
                          <div key={widget.id} className="px-4 pt-3">
                            <label className="block text-[10px] text-slate-400 mb-1">
                              {widget.title}
                            </label>
                            <input
                              type="text"
                              placeholder={widget.placeholder || widget.subtitle || 'Escribe...'}
                              className="w-full px-3 py-2 text-xs rounded-lg bg-[#111827] border border-slate-800 text-slate-100"
                            />
                          </div>
                        );

                      default:
                        return (
                          <div key={widget.id} className="px-4 pt-3">
                            <div className="text-xs font-semibold">{widget.title}</div>
                            {widget.subtitle && (
                              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                                {widget.subtitle}
                              </p>
                            )}
                          </div>
                        );
                    }
                  })}
              </div>
            )}
          </div>

          {/* Android App Bottom Navigation Bar */}
          <nav className="grid grid-flow-col auto-cols-fr border-t border-slate-800/90 bg-[#090D14] px-1.5 py-2 shrink-0 z-20">
            {project.screens.map((scr) => {
              const active = scr.id === activeScreen?.id;
              return (
                <button
                  key={scr.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({ ...prev, activeScreenId: scr.id }))
                  }
                  className={`py-1 px-1 text-[10px] font-medium truncate rounded-md transition-colors ${
                    active
                      ? 'text-emerald-400 bg-emerald-500/10'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {scr.name}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Device Info Line (clean unboxed metadata) */}
      <div className="w-full max-w-[330px] mt-3 text-center text-[11px] text-slate-400">
        <span>{project.name}</span>
        <span className="mx-1.5" aria-hidden="true">·</span>
        <span>{activeScreen?.name}</span>
        <span className="mx-1.5" aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">
          {project.sdkConfig.uiFramework}
        </span>
      </div>
    </aside>
  );
};

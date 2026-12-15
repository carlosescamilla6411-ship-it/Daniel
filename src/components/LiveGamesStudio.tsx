import React, { useState } from 'react';
import {
  Camera,
  Gamepad2,
  Gift,
  MessageSquare,
  Plus,
  Radio,
  SplitSquareHorizontal,
  Trash2,
  Video,
} from 'lucide-react';
import { AppProject, LiveBroadcastMode } from '../types/studio';
import { STUDIO_ASSETS } from '../data/presets';

interface LiveGamesStudioProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
  onJumpToLivePreview: (mode: LiveBroadcastMode) => void;
}

export const LiveGamesStudio: React.FC<LiveGamesStudioProps> = ({
  project,
  onUpdateProject,
  onJumpToLivePreview,
}) => {
  const { liveConfig } = project;
  const [newClipTitle, setNewClipTitle] = useState('');
  const [newClipCreator, setNewClipCreator] = useState('');
  const [newClipAsset, setNewClipAsset] = useState<string>(STUDIO_ASSETS.gamingArena);
  const [newGiftName, setNewGiftName] = useState('');
  const [newGiftCoins, setNewGiftCoins] = useState(200);

  const updateLive = (patch: Partial<AppProject['liveConfig']>) => {
    onUpdateProject((prev) => ({
      ...prev,
      liveConfig: { ...prev.liveConfig, ...patch },
    }));
  };

  const handleModeChange = (mode: LiveBroadcastMode) => {
    updateLive({
      mode,
      enablePkSplit: mode === 'pk_battle',
      enableGameHud: mode === 'game_live' ? true : liveConfig.enableGameHud,
    });
    onJumpToLivePreview(mode);
  };

  const handleAddClip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClipTitle.trim()) return;
    const creator = newClipCreator.trim() || 'Creador Nuevo';
    const handle = `@${creator.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`;
    updateLive({
      clips: [
        {
          id: `clip_${Date.now()}`,
          creator,
          handle,
          title: newClipTitle.trim(),
          gameOrCategory: 'Directo Creado',
          likes: 120,
          comments: 14,
          shares: 9,
          imageUrl: newClipAsset,
          avatarUrl: STUDIO_ASSETS.avatarAlex,
          isLive: true,
          viewers: 480,
        },
        ...liveConfig.clips,
      ],
    });
    setNewClipTitle('');
    setNewClipCreator('');
  };

  const handleAddGift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGiftName.trim()) return;
    updateLive({
      gifts: [
        ...liveConfig.gifts,
        {
          id: `gift_${Date.now()}`,
          name: newGiftName.trim(),
          coins: Math.max(1, Number(newGiftCoins) || 50),
          accent: '#10B981',
        },
      ],
    });
    setNewGiftName('');
    setNewGiftCoins(200);
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto">
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420] shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Estudio TikLive y Directos de Juegos
          </h2>
          <p className="text-xs text-slate-400">
            Configura feeds verticales tipo TikTok, captura de videojuegos en vivo, chat y regalos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => updateLive({ isBroadcasting: !liveConfig.isBroadcasting })}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            liveConfig.isBroadcasting
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          {liveConfig.isBroadcasting ? 'Detener señal en vivo' : 'Iniciar transmisión en vivo'}
        </button>
      </div>

      <div className="p-6 space-y-8 max-w-4xl">
        {/* Section 1: Mode Selector */}
        <section>
          <h3 className="text-xs font-semibold text-slate-300 mb-3">
            01. Formato de experiencia social y transmisión
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                {
                  id: 'tiktok_feed' as const,
                  title: 'Feed Vertical TikLive',
                  desc: 'Videos cortos 9:16 deslizables con likes, comentarios y salto directo a Live.',
                  icon: Video,
                },
                {
                  id: 'game_live' as const,
                  title: 'Directo de Juegos Android',
                  desc: 'Captura de pantalla 60–120fps, mando táctil HUD, cámara frontal y chat.',
                  icon: Gamepad2,
                },
                {
                  id: 'pk_battle' as const,
                  title: 'Batalla PK en Vivo',
                  desc: 'Pantalla dividida para 2 streamers compitiendo por regalos en tiempo real.',
                  icon: SplitSquareHorizontal,
                },
              ]
            ).map((option) => {
              const Icon = option.icon;
              const active = liveConfig.mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleModeChange(option.id)}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-emerald-500/10 border-emerald-500/50'
                      : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 mb-2.5 ${active ? 'text-emerald-400' : 'text-slate-400'}`}
                  />
                  <div className="text-sm font-semibold text-slate-100">{option.title}</div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{option.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 2: Broadcast Engine & Overlays */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-slate-800/80">
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-300">
              02. Parámetros de señal y captura de juego
            </h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Título del directo
              </label>
              <input
                type="text"
                value={liveConfig.streamTitle}
                onChange={(e) => updateLive({ streamTitle: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Juego o categoría transmitida
              </label>
              <input
                type="text"
                value={liveConfig.activeGameTitle}
                onChange={(e) => updateLive({ activeGameTitle: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Protocolo</label>
                <select
                  value={liveConfig.protocol}
                  onChange={(e) =>
                    updateLive({
                      protocol: e.target.value as AppProject['liveConfig']['protocol'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="WebRTC Ultra-Baja Latencia">WebRTC Ultra-Baja Latencia</option>
                  <option value="RTMP / SRT Pro">RTMP / SRT Pro</option>
                  <option value="HLS Adaptativo">HLS Adaptativo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Resolución y FPS
                </label>
                <select
                  value={liveConfig.resolution}
                  onChange={(e) =>
                    updateLive({
                      resolution: e.target.value as AppProject['liveConfig']['resolution'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="720p 60fps">720p 60fps</option>
                  <option value="1080p 60fps">1080p 60fps</option>
                  <option value="1440p 120fps">1440p 120fps</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-400">Bitrate de video</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {liveConfig.bitrateKbps.toLocaleString()} kbps
                </span>
              </div>
              <input
                type="range"
                min={2500}
                max={15000}
                step={500}
                value={liveConfig.bitrateKbps}
                onChange={(e) => updateLive({ bitrateKbps: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-300 mb-3">
              03. Capas interactivas sobre el video
            </h3>

            {[
              {
                key: 'enableLiveChat' as const,
                label: 'Chat de espectadores en tiempo real',
                desc: 'Permite escribir mensajes dentro de la sala.',
                icon: MessageSquare,
              },
              {
                key: 'enableGifts' as const,
                label: 'Regalos animados y monedas',
                desc: 'Barra inferior para enviar regalos al streamer.',
                icon: Gift,
              },
              {
                key: 'enableGameHud' as const,
                label: 'HUD y controles táctiles de juego',
                desc: 'Joystick virtual y botones de acción A/B.',
                icon: Gamepad2,
              },
              {
                key: 'enableFaceCamOverlay' as const,
                label: 'Ventana flotante de FaceCam',
                desc: 'Cámara frontal del jugador sobre el gameplay.',
                icon: Camera,
              },
              {
                key: 'enablePkSplit' as const,
                label: 'Marcador de Batalla PK 1 vs 1',
                desc: 'Barra competitiva entre dos creadores en vivo.',
                icon: SplitSquareHorizontal,
              },
            ].map((toggle) => {
              const Icon = toggle.icon;
              const enabled = liveConfig[toggle.key];
              return (
                <button
                  key={toggle.key}
                  type="button"
                  onClick={() => updateLive({ [toggle.key]: !enabled })}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-[#111827] border border-slate-800 hover:border-slate-700 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100">
                        {toggle.label}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {toggle.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      enabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {enabled ? 'Activo' : 'Inactivo'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 3: Vertical Feed Clips & Gift Catalog */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-slate-800/80">
          {/* Clips */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300 mb-3">
              04. Clips del Feed Vertical ({liveConfig.clips.length})
            </h3>

            <form onSubmit={handleAddClip} className="space-y-2.5 mb-4 p-3.5 rounded-xl bg-[#111827] border border-slate-800">
              <input
                type="text"
                value={newClipCreator}
                onChange={(e) => setNewClipCreator(e.target.value)}
                placeholder="Nombre del creador (ej. Lucas Gamer)"
                className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
              />
              <input
                type="text"
                value={newClipTitle}
                onChange={(e) => setNewClipTitle(e.target.value)}
                placeholder="Descripción del clip o directo..."
                className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newClipAsset}
                  onChange={(e) => setNewClipAsset(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value={STUDIO_ASSETS.gamingArena}>Escena Gaming Arena</option>
                  <option value={STUDIO_ASSETS.creatorMusic}>Estudio Musical</option>
                  <option value={STUDIO_ASSETS.streetSkate}>Deporte Urbano Skate</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Publicar
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {liveConfig.clips.map((clip) => (
                <div
                  key={clip.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#111827] border border-slate-800"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={clip.imageUrl}
                      alt={clip.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-14 rounded-md object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {clip.creator} · {clip.handle}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {clip.title}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {clip.likes.toLocaleString()} me gusta
                      </div>
                    </div>
                  </div>
                  {liveConfig.clips.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateLive({
                          clips: liveConfig.clips.filter((c) => c.id !== clip.id),
                        })
                      }
                      className="p-1.5 text-slate-500 hover:text-rose-400 shrink-0"
                      title="Eliminar clip"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Gifts */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300 mb-3">
              05. Catálogo de Regalos Live ({liveConfig.gifts.length})
            </h3>

            <form
              onSubmit={handleAddGift}
              className="flex items-center gap-2 mb-4 p-3.5 rounded-xl bg-[#111827] border border-slate-800"
            >
              <input
                type="text"
                value={newGiftName}
                onChange={(e) => setNewGiftName(e.target.value)}
                placeholder="Nombre del regalo"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
              />
              <input
                type="number"
                value={newGiftCoins}
                onChange={(e) => setNewGiftCoins(Number(e.target.value))}
                className="w-24 px-3 py-2 text-xs font-mono tabular-nums bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Añadir
              </button>
            </form>

            <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-[#111827] overflow-hidden">
              {liveConfig.gifts.map((gift) => (
                <div
                  key={gift.id}
                  className="flex items-center justify-between px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Gift className="w-3.5 h-3.5 text-amber-400" />
                    <span className="font-medium text-slate-100">{gift.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-slate-400">
                      {gift.coins.toLocaleString()} monedas
                    </span>
                    {liveConfig.gifts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateLive({
                            gifts: liveConfig.gifts.filter((g) => g.id !== gift.id),
                          })
                        }
                        className="text-slate-500 hover:text-rose-400"
                        title="Quitar regalo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

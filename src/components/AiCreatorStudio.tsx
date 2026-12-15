import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Database,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  PackageCheck,
  RefreshCw,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { AppProject, StudioTab } from '../types/studio';

export interface AiGeneratedPayload {
  name: string;
  packageName: string;
  category: string;
  screens: AppProject['screens'];
  logicFlows: AppProject['logicFlows'];
  databaseTables: AppProject['databaseTables'];
  liveConfig?: Partial<AppProject['liveConfig']> | null;
  ndkEnabled?: boolean;
  ndkJniExports?: string[];
}

interface ApkBuildState {
  phase: 'idle' | 'starting' | 'compiling' | 'ready' | 'needs_setup' | 'failed';
  runId?: number | null;
  artifactId?: number | null;
  artifactSizeBytes?: number | null;
  workflowUrl?: string;
  missingEnv?: string[];
  errorMessage?: string;
  appName?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  changes?: string[];
  error?: boolean;
  appName?: string;
  builtProject?: AppProject;
  apkBuild?: ApkBuildState;
}

interface AiCreatorStudioProps {
  project: AppProject;
  onApplyAiApp: (
    payload: AiGeneratedPayload,
    mode: 'new_app' | 'modify_current'
  ) => AppProject;
  onNavigateTab: (tab: StudioTab) => void;
  onOpenExportModal: () => void;
  onLaunchStandalone: (project: AppProject) => Promise<string | null>;
}

const STARTER_PROMPTS = [
  {
    title: 'App tipo TikTok para directos de juegos',
    prompt:
      'Créame una app Android tipo TikTok para hacer directos de videojuegos a 60fps con NDK Vulkan, mando táctil HUD, chat en vivo, barra de regalos con monedas y base de datos de streamers y regalos.',
  },
  {
    title: 'App de tienda con pedidos en vivo',
    prompt:
      'Créame una app Android de tienda de tecnología y accesorios gamer con pantalla de catálogo conectada a base de datos de productos, botón de compra rápida con flujo visual y panel de métricas.',
  },
  {
    title: 'Red social de música y Batallas PK',
    prompt:
      'Créame una app Android para músicos en directo con Batalla PK 1 vs 1 dividida, cámara frontal FaceCam, regalos animados, audio Oboe NDK de baja latencia y tabla de artistas.',
  },
  {
    title: 'Añadir pantalla de perfil y ranking',
    prompt:
      'Agrega a mi app actual una pantalla nueva de Ranking con tabla de base de datos de mejores jugadores, fila de métricas y un botón para subir puntos usando una función C++ NDK.',
  },
];

export const AiCreatorStudio: React.FC<AiCreatorStudioProps> = ({
  project,
  onApplyAiApp,
  onNavigateTab,
  onOpenExportModal,
  onLaunchStandalone,
}) => {
  const [buildMode, setBuildMode] = useState<'new_app' | 'modify_current'>('new_app');
  const [autoCompileApk, setAutoCompileApk] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe la aplicación Android que quieres crear. Yo diseño automáticamente las pantallas, bloques visuales, base de datos, módulo TikLive / juegos, permisos SDK, motor NDK C++ y disparo la compilación del archivo .APK real al terminar.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pollTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = pollTimers.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearInterval(t));
    };
  }, []);

  const updateMessageApk = (msgId: string, apkBuild: ApkBuildState) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, apkBuild } : m))
    );
  };

  const startApkCompilation = async (msgId: string, targetProject: AppProject) => {
    if (pollTimers.current[msgId]) {
      window.clearInterval(pollTimers.current[msgId]);
      delete pollTimers.current[msgId];
    }

    updateMessageApk(msgId, {
      phase: 'starting',
      appName: targetProject.name,
    });

    try {
      const res = await fetch('/api/apk/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: targetProject }),
      });
      const data = await res.json();

      if (!res.ok) {
        updateMessageApk(msgId, {
          phase: 'failed',
          errorMessage: data.error || 'No se pudo iniciar la compilación del APK.',
          appName: targetProject.name,
        });
        return;
      }

      if (data.status === 'needs_setup') {
        updateMessageApk(msgId, {
          phase: 'needs_setup',
          missingEnv: data.missingEnv || ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO'],
          appName: targetProject.name,
        });
        return;
      }

      const runId = data.runId as number | null;
      updateMessageApk(msgId, {
        phase: 'compiling',
        runId,
        workflowUrl: data.workflowUrl,
        appName: targetProject.name,
      });

      if (runId) {
        const timerId = window.setInterval(async () => {
          try {
            const stRes = await fetch(`/api/apk/status/${runId}`);
            if (!stRes.ok) return;
            const st = await stRes.json();

            if (st.status === 'completed') {
              window.clearInterval(timerId);
              delete pollTimers.current[msgId];

              if (st.conclusion === 'success' && st.artifactId) {
                updateMessageApk(msgId, {
                  phase: 'ready',
                  runId,
                  artifactId: st.artifactId,
                  artifactSizeBytes: st.artifactSizeBytes,
                  workflowUrl: st.workflowUrl,
                  appName: targetProject.name,
                });
              } else {
                updateMessageApk(msgId, {
                  phase: 'failed',
                  runId,
                  workflowUrl: st.workflowUrl,
                  errorMessage:
                    'La compilación en GitHub Actions terminó con errores. Revisa el registro de la compilación.',
                  appName: targetProject.name,
                });
              }
            }
          } catch {
            // Keep polling on transient network glitch
          }
        }, 6000);
        pollTimers.current[msgId] = timerId;
      }
    } catch (err: unknown) {
      updateMessageApk(msgId, {
        phase: 'failed',
        errorMessage:
          err instanceof Error ? err.message : 'Error de red al compilar APK.',
        appName: targetProject.name,
      });
    }
  };

  const sendPrompt = async (
    textToSend: string,
    overrideMode?: 'new_app' | 'modify_current'
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const effectiveMode = overrideMode || buildMode;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setPrompt('');
    setLoading(true);

    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    });

    try {
      const response = await fetch('/api/ai/build-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          mode: effectiveMode,
          currentProject: effectiveMode === 'modify_current' ? project : undefined,
          history: nextHistory
            .filter((m) => !m.error)
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo generar la aplicación.');
      }

      let resultingProject = project;
      if (
        data.generated &&
        Array.isArray(data.generated.screens) &&
        data.generated.screens.length > 0
      ) {
        resultingProject = onApplyAiApp(
          data.generated as AiGeneratedPayload,
          effectiveMode
        );
      }

      const assistantMsgId = `a_${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: 'assistant',
          text:
            data.assistantReply ||
            'Aplicación generada y cargada en la vista previa Android.',
          changes: Array.isArray(data.changesSummary) ? data.changesSummary : [],
          appName: resultingProject.name,
          builtProject: resultingProject,
          apkBuild: autoCompileApk
            ? { phase: 'starting', appName: resultingProject.name }
            : { phase: 'idle', appName: resultingProject.name },
        },
      ]);

      if (autoCompileApk) {
        startApkCompilation(assistantMsgId, resultingProject);
      }
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Ocurrió un error al contactar con la IA.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: errMsg,
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(prompt);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-header with mode switcher and auto-APK toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420] shrink-0">
        <div>
          <h1 className="text-sm font-semibold text-slate-100">
            Creador de Apps Android con IA
          </h1>
          <p className="text-xs text-slate-400">
            Pide tu app con tus palabras; la IA construye el proyecto completo y genera tu archivo .APK real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAutoCompileApk((v) => !v)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              autoCompileApk
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-[#090D14] text-slate-400 border-slate-800'
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            Auto-compilar .APK: {autoCompileApk ? 'Sí' : 'No'}
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#090D14] rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setBuildMode('new_app')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                buildMode === 'new_app'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Crear app nueva
            </button>
            <button
              type="button"
              onClick={() => setBuildMode('modify_current')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                buildMode === 'modify_current'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Editar app actual
            </button>
          </div>
        </div>
      </div>

      {/* Chat & Prompt Starters Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length <= 1 && (
            <div>
              <div className="text-xs font-medium text-slate-400 mb-3">
                Ejemplos rápidos para empezar con un clic
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item, idx) => (
                  <button
                    key={item.title}
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      sendPrompt(
                        item.prompt,
                        idx === 3 ? 'modify_current' : 'new_app'
                      )
                    }
                    className="p-4 rounded-xl bg-[#111827] hover:bg-[#172135] border border-slate-800 hover:border-emerald-500/40 text-left transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-100">
                      {item.title}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conversation Messages */}
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white'
                      : msg.error
                        ? 'bg-rose-950/50 border border-rose-800/70 text-rose-200'
                        : 'bg-[#111827] border border-slate-800 text-slate-100'
                  }`}
                >
                  {msg.role === 'assistant' && !msg.error && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AndroForge IA</span>
                      {msg.appName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-400 font-normal">
                            {msg.appName}
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </p>

                  {msg.changes && msg.changes.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5">
                      {msg.changes.map((chg, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 text-xs text-slate-300"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                          <span>{chg}</span>
                        </div>
                      ))}

                      {/* Integrated Real APK Compiler Status Section */}
                      {msg.apkBuild && (
                        <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2.5">
                          {(msg.apkBuild.phase === 'starting' ||
                            msg.apkBuild.phase === 'compiling') && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
                              <div className="flex items-center gap-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                <span>
                                  {msg.apkBuild.phase === 'starting'
                                    ? 'Enviando proyecto Android Gradle + NDK al compilador real...'
                                    : 'Compilando .APK real con Java 17, Gradle, Android SDK y NDK (~2 min)...'}
                                </span>
                              </div>
                              {msg.apkBuild.workflowUrl && (
                                <a
                                  href={msg.apkBuild.workflowUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white underline"
                                >
                                  Ver compilación
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          )}

                          {msg.apkBuild.phase === 'ready' && msg.apkBuild.artifactId && (
                            <div className="flex flex-wrap items-center justify-between gap-3 py-2 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/35">
                              <div className="text-xs text-emerald-200">
                                <span className="font-semibold">APK real compilado</span>
                                {msg.apkBuild.artifactSizeBytes ? (
                                  <span className="text-emerald-300/80 font-mono tabular-nums ml-2">
                                    · {(msg.apkBuild.artifactSizeBytes / (1024 * 1024)).toFixed(1)} MB
                                  </span>
                                ) : null}
                              </div>
                              <a
                                href={`/api/apk/download/${msg.apkBuild.artifactId}?name=${encodeURIComponent(
                                  msg.apkBuild.appName || 'androforge'
                                )}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Descargar .APK real
                              </a>
                            </div>
                          )}

                          {msg.apkBuild.phase === 'needs_setup' && (
                            <div className="p-3 rounded-lg bg-[#0B101A] border border-slate-800 space-y-2 text-xs">
                              <div className="flex items-start gap-2 text-amber-300 font-medium">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                  Activa el compilador automático de .APK real una sola vez
                                </span>
                              </div>
                              <p className="text-slate-400 leading-relaxed">
                                Agrega en <span className="text-slate-200 font-medium">Settings &gt; Secrets</span> estas 3 variables de tu cuenta GitHub para que cada app creada por la IA compile y descargue su archivo <span className="font-mono text-emerald-300">.apk</span> real aquí mismo:
                              </p>
                              <div className="font-mono text-[11px] text-slate-300 space-y-0.5">
                                <div>GITHUB_TOKEN · GITHUB_OWNER · GITHUB_REPO</div>
                              </div>
                              {msg.builtProject && (
                                <div className="pt-1 flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startApkCompilation(msg.id, msg.builtProject!)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    Compilar .APK ahora
                                  </button>
                                  <button
                                    type="button"
                                    onClick={onOpenExportModal}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#182235] hover:bg-[#1F2D45] border border-slate-700 text-slate-200 rounded-lg"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Descargar proyecto Gradle
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {msg.apkBuild.phase === 'failed' && (
                            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-900/60 text-xs text-rose-200 space-y-2">
                              <div>{msg.apkBuild.errorMessage}</div>
                              {msg.builtProject && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startApkCompilation(msg.id, msg.builtProject!)
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-rose-700 hover:bg-rose-600 text-white rounded-lg"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  Reintentar compilar .APK
                                </button>
                              )}
                            </div>
                          )}

                          {msg.apkBuild.phase === 'idle' && msg.builtProject && (
                            <button
                              type="button"
                              onClick={() => startApkCompilation(msg.id, msg.builtProject!)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              Compilar .APK real
                            </button>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {msg.builtProject && (
                          <button
                            type="button"
                            onClick={() => onLaunchStandalone(msg.builtProject!)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            Instalar en celular ahora
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigateTab('design')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#182235] hover:bg-[#1F2D45] border border-slate-700 text-slate-100 rounded-lg transition-colors"
                        >
                          <Layers className="w-3.5 h-3.5 text-emerald-400" />
                          Editar pantallas y bloques
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('database')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#182235] hover:bg-[#1F2D45] border border-slate-700 text-slate-100 rounded-lg transition-colors"
                        >
                          <Database className="w-3.5 h-3.5 text-emerald-400" />
                          Ver base de datos
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3.5 bg-[#111827] border border-slate-800 text-slate-200 flex items-center gap-3 text-xs">
                  <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                  <span>
                    Diseñando pantallas Android, bloques visuales, base de datos, SDK y NDK C++...
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Prompt Composer */}
      <div className="px-6 py-4 border-t border-slate-800/80 bg-[#0C111B] shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="flex items-end gap-2.5 p-2 rounded-xl bg-[#111827] border border-slate-800 focus-within:border-emerald-500/60 transition-colors">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendPrompt(prompt);
                }
              }}
              placeholder={
                buildMode === 'new_app'
                  ? 'Describe la app Android que quieres crear (ej. app tipo TikTok para directos de juegos con chat, regalos y base de datos)...'
                  : `Pide cambios para «${project.name}» (ej. agrega una pantalla de tienda o activa Batalla PK)...`
              }
              className="flex-1 bg-transparent px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition-colors shrink-0"
              aria-label="Generar app con IA"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Pulsa Enter para construir · La vista previa Android y compilación .APK corren automáticamente
            </span>
            <span>Kotlin · C++ NDK · C# · Dart · APK</span>
          </div>
        </form>
      </div>
    </div>
  );
};

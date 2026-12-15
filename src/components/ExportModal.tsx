import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  PackageCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { AppProject } from '../types/studio';
import { exportProjectZip } from '../utils/codeGenerators';
import { PWAInstallButton } from './PWAInstallButton';

interface ExportModalProps {
  project: AppProject;
  open: boolean;
  onClose: () => void;
  onLaunchStandalone: (project: AppProject) => Promise<string | null>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  open,
  onClose,
  onLaunchStandalone,
}) => {
  const [selected, setSelected] = useState({
    kotlin: true,
    cpp_ndk: true,
    csharp: true,
    dart: true,
    database: true,
    cloudApkBuilder: true,
  });
  const [exportingZip, setExportingZip] = useState(false);
  const [zipDone, setZipDone] = useState(false);

  const [publishingInstant, setPublishingInstant] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [apkPhase, setApkPhase] = useState<
    'idle' | 'starting' | 'compiling' | 'ready' | 'needs_setup' | 'failed'
  >('idle');
  const [artifactId, setArtifactId] = useState<number | null>(null);
  const [workflowUrl, setWorkflowUrl] = useState<string | null>(null);
  const [apkError, setApkError] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  if (!open) return null;

  const handlePublishInstant = async (openNow: boolean) => {
    setPublishingInstant(true);
    try {
      const res = await fetch('/api/apps/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      const data = await res.json();
      if (res.ok && data.launchPath) {
        const fullUrl = `${window.location.origin}${data.launchPath}`;
        setPublishedUrl(fullUrl);
        if (openNow) {
          onClose();
          await onLaunchStandalone(project);
        }
      }
    } finally {
      setPublishingInstant(false);
    }
  };

  const handleCopyPublishedUrl = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCompileRealApk = async () => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setApkPhase('starting');
    setApkError(null);
    setArtifactId(null);

    try {
      const res = await fetch('/api/apk/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      const data = await res.json();

      if (!res.ok) {
        setApkPhase('failed');
        setApkError(data.error || 'No se pudo iniciar la compilación del APK.');
        return;
      }

      if (data.status === 'needs_setup') {
        setApkPhase('needs_setup');
        return;
      }

      setApkPhase('compiling');
      setWorkflowUrl(data.workflowUrl || null);

      if (data.runId) {
        pollRef.current = window.setInterval(async () => {
          try {
            const stRes = await fetch(`/api/apk/status/${data.runId}`);
            if (!stRes.ok) return;
            const st = await stRes.json();
            if (st.status === 'completed') {
              if (pollRef.current) {
                window.clearInterval(pollRef.current);
                pollRef.current = null;
              }
              if (st.conclusion === 'success' && st.artifactId) {
                setArtifactId(st.artifactId);
                setApkPhase('ready');
              } else {
                setApkPhase('failed');
                setApkError(
                  'La compilación en GitHub Actions falló. Revisa el enlace del workflow.'
                );
              }
            }
          } catch {
            // Continue polling
          }
        }, 6000);
      }
    } catch (err: unknown) {
      setApkPhase('failed');
      setApkError(err instanceof Error ? err.message : 'Error de red.');
    }
  };

  const handleDownloadZip = async () => {
    setExportingZip(true);
    try {
      await exportProjectZip(project, selected);
      setZipDone(true);
      setTimeout(() => setZipDone(false), 1500);
    } finally {
      setExportingZip(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#111827] border border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Instalar app en Android y exportar APK
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Instala «{project.name}» al instante en tu celular o compila el paquete nativo Android SDK + NDK.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Option 1: Instant Android Install (PWA — works immediately with zero external setup) */}
        <div className="py-5 border-b border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-100">
                1. Instalar en tu celular al instante (sin GitHub)
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Abre «{project.name}» en pantalla completa con icono propio para instalar en Android y usar incluso sin conexión.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={publishingInstant}
                onClick={() => handlePublishInstant(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap"
              >
                {publishingInstant ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Smartphone className="w-4 h-4" />
                )}
                Abrir e instalar app
              </button>
              <button
                type="button"
                disabled={publishingInstant}
                onClick={() => handlePublishInstant(false)}
                className="px-3 py-2 text-xs font-medium bg-[#182235] hover:bg-[#22304A] border border-slate-700 text-slate-200 rounded-lg whitespace-nowrap"
              >
                Crear enlace
              </button>
            </div>
          </div>

          {publishedUrl && (
            <div className="p-3 rounded-lg bg-[#0B101A] border border-emerald-500/35 space-y-2">
              <div className="text-xs text-emerald-300 font-medium">
                Enlace directo listo para abrir en Chrome en tu celular e instalar:
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publishedUrl}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono bg-[#111827] border border-slate-800 rounded-md text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleCopyPublishedUrl}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-md shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  En Chrome Android: menú (⋮) → Instalar aplicación.
                </span>
                <PWAInstallButton
                  label="Instalar estudio"
                  appTitle={project.name}
                  compact
                />
              </div>
            </div>
          )}
        </div>

        {/* Option 2: Real Cloud APK Compilation (GitHub Actions) */}
        <div className="py-5 border-b border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-100">
                2. Compilar archivo .APK nativo (SDK + NDK)
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Compila Java 17, Gradle, Kotlin y C++ NDK en tu compilador conectado en la nube.
              </div>
            </div>
            <button
              type="button"
              disabled={apkPhase === 'starting' || apkPhase === 'compiling'}
              onClick={handleCompileRealApk}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#182235] hover:bg-[#22304A] border border-slate-700 disabled:opacity-50 text-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {apkPhase === 'starting' || apkPhase === 'compiling' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Compilando .APK...
                </>
              ) : (
                <>
                  <PackageCheck className="w-4 h-4 text-emerald-400" />
                  Compilar .APK
                </>
              )}
            </button>
          </div>

          {apkPhase === 'compiling' && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs text-emerald-200">
              <span>Compilando con Java 17 + Gradle + Android SDK + NDK...</span>
              {workflowUrl && (
                <a
                  href={workflowUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  Ver progreso
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {apkPhase === 'ready' && artifactId && (
            <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-emerald-200">
                Archivo .APK real listo para instalar en Android
              </span>
              <a
                href={`/api/apk/download/${artifactId}?name=${encodeURIComponent(project.name)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar .APK
              </a>
            </div>
          )}

          {apkPhase === 'needs_setup' && (
            <div className="p-3 rounded-lg bg-[#0B101A] border border-slate-800 space-y-1 text-xs">
              <div className="flex items-center gap-2 text-amber-300 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Opcional: conecta GitHub en Settings &gt; Secrets para .APK</span>
              </div>
              <p className="text-slate-400">
                Define <span className="font-mono text-slate-200">GITHUB_TOKEN</span>,{' '}
                <span className="font-mono text-slate-200">GITHUB_OWNER</span> y{' '}
                <span className="font-mono text-slate-200">GITHUB_REPO</span>. Si no quieres configurar GitHub, usa la Opción 1 arriba para instalar al instante.
              </p>
            </div>
          )}

          {apkPhase === 'failed' && apkError && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-200">
              {apkError}
            </div>
          )}
        </div>

        {/* Option 3: Multi-Language Source Bundle */}
        <div className="py-5 space-y-2.5">
          <div className="text-sm font-semibold text-slate-100 mb-1">
            3. Descargar código fuente (Kotlin, C++, C#, Dart y Base de Datos)
          </div>
          {[
            {
              key: 'kotlin' as const,
              title: 'Proyecto Android Gradle (Kotlin + Manifest + res/)',
              detail: `API ${project.sdkConfig.compileSdk} · Listo para Android Studio`,
            },
            {
              key: 'cpp_ndk' as const,
              title: 'Android NDK · C++ Nativo + CMakeLists',
              detail: `${project.ndkConfig.cppStandard} · ${project.ndkConfig.graphicsApi}`,
            },
            {
              key: 'csharp' as const,
              title: 'C# (.NET MAUI Android / Unity Engine)',
              detail: 'Controlador de Live, Gamepad y modelos',
            },
            {
              key: 'dart' as const,
              title: 'Dart (Flutter Multiplataforma)',
              detail: 'Aplicación Flutter generada desde tus pantallas',
            },
            {
              key: 'database' as const,
              title: 'Base de Datos · SQL Room + JSON',
              detail: `${project.databaseTables.length} tablas y registros iniciales`,
            },
          ].map((item) => {
            const active = selected[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSelected((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                  active
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-[#0B101A] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {item.detail}
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                    active
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'border-slate-700 bg-transparent'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={exportingZip || !Object.values(selected).some(Boolean)}
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#182235] hover:bg-[#22304A] border border-slate-700 disabled:opacity-50 text-slate-100 rounded-lg transition-colors"
          >
            {zipDone ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Código descargado
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                {exportingZip ? 'Preparando...' : 'Descargar código fuente'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  Plus,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { AppProject } from '../types/studio';
import {
  generateCMakeLists,
  generateCppNdkCode,
  generateCSharpCode,
  generateDartCode,
  generateGitHubApkWorkflow,
  generateGradleAndManifest,
  generateKotlinCode,
} from '../utils/codeGenerators';

interface SdkNdkStudioProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
  onOpenExportModal: () => void;
}

type SubTab = 'sdk' | 'ndk' | 'languages';
type CodeFileTab = 'kotlin' | 'cpp_ndk' | 'cmake' | 'csharp' | 'dart' | 'gradle' | 'cloud_apk';

export const SdkNdkStudio: React.FC<SdkNdkStudioProps> = ({
  project,
  onUpdateProject,
  onOpenExportModal,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('sdk');
  const [codeTab, setCodeTab] = useState<CodeFileTab>('kotlin');
  const [permFilter, setPermFilter] = useState<string>('Todas');
  const [newJniFn, setNewJniFn] = useState('');
  const [copied, setCopied] = useState(false);

  const { sdkConfig, ndkConfig } = project;

  const updateSdk = (patch: Partial<AppProject['sdkConfig']>) => {
    onUpdateProject((prev) => ({
      ...prev,
      sdkConfig: { ...prev.sdkConfig, ...patch },
    }));
  };

  const updateNdk = (patch: Partial<AppProject['ndkConfig']>) => {
    onUpdateProject((prev) => ({
      ...prev,
      ndkConfig: { ...prev.ndkConfig, ...patch },
    }));
  };

  const togglePermission = (id: string) => {
    updateSdk({
      permissions: sdkConfig.permissions.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    });
  };

  const handleAddJni = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newJniFn.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleaned || ndkConfig.jniExports.includes(cleaned)) return;
    updateNdk({ jniExports: [...ndkConfig.jniExports, cleaned] });
    setNewJniFn('');
  };

  const activeCode = (() => {
    switch (codeTab) {
      case 'kotlin':
        return generateKotlinCode(project);
      case 'cpp_ndk':
        return generateCppNdkCode(project);
      case 'cmake':
        return generateCMakeLists(project);
      case 'csharp':
        return generateCSharpCode(project);
      case 'dart':
        return generateDartCode(project);
      case 'gradle':
        return generateGradleAndManifest(project);
      case 'cloud_apk':
        return generateGitHubApkWorkflow(project);
    }
  })();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const filteredPermissions =
    permFilter === 'Todas'
      ? sdkConfig.permissions
      : sdkConfig.permissions.filter((p) => p.category === permFilter);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-navigation bar cleanly separating SDK, NDK, and Multi-Language Code */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420] shrink-0">
        <div className="flex items-center gap-1 p-1 bg-[#090D14] rounded-lg border border-slate-800">
          {(
            [
              { id: 'sdk' as const, label: 'Android SDK Completo', icon: Smartphone },
              { id: 'ndk' as const, label: 'NDK C/C++ Nativo', icon: Cpu },
              { id: 'languages' as const, label: 'Kotlin · C++ · C# · Dart', icon: Code2 },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenExportModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Descargar paquete ZIP
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6">
        {subTab === 'sdk' && (
          <div className="max-w-4xl space-y-8">
            {/* Core SDK configuration */}
            <section>
              <h3 className="text-sm font-semibold text-slate-100 mb-1">
                01. Configuración del Android SDK sin límites
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Define versiones de API, paquete de publicación y librerías Jetpack activas.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    ID de Paquete Android
                  </label>
                  <input
                    type="text"
                    value={project.packageName}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        packageName: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Min SDK (Compatibilidad)
                  </label>
                  <select
                    value={sdkConfig.minSdk}
                    onChange={(e) => updateSdk({ minSdk: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value={21}>API 21 (Android 5.0)</option>
                    <option value={24}>API 24 (Android 7.0)</option>
                    <option value={26}>API 26 (Android 8.0)</option>
                    <option value={29}>API 29 (Android 10)</option>
                    <option value={31}>API 31 (Android 12)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Target / Compile SDK
                  </label>
                  <select
                    value={sdkConfig.compileSdk}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateSdk({ compileSdk: val, targetSdk: val });
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value={34}>API 34 (Android 14)</option>
                    <option value={35}>API 35 (Android 15)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Motor de Interfaz
                  </label>
                  <select
                    value={sdkConfig.uiFramework}
                    onChange={(e) =>
                      updateSdk({
                        uiFramework: e.target.value as AppProject['sdkConfig']['uiFramework'],
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Jetpack Compose">Jetpack Compose</option>
                    <option value="XML Material 3">XML Material 3</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Jetpack & Media SDK Modules */}
            <section className="pt-6 border-t border-slate-800/80">
              <h3 className="text-sm font-semibold text-slate-100 mb-3">
                02. Módulos SDK integrados
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'cameraX' as const, label: 'CameraX HDR', desc: 'Video y filtros' },
                    { key: 'media3ExoPlayer' as const, label: 'Media3 ExoPlayer', desc: 'Feed vertical fluido' },
                    { key: 'roomDatabase' as const, label: 'Room SQLite', desc: 'Persistencia local' },
                    { key: 'webrtcNative' as const, label: 'WebRTC Nativo', desc: 'Directos baja latencia' },
                    { key: 'playBilling' as const, label: 'Play Billing', desc: 'Regalos y monedas' },
                    { key: 'vulkanGameSdk' as const, label: 'Android Game SDK', desc: 'Frame pacing 120Hz' },
                    { key: 'workManager' as const, label: 'WorkManager', desc: 'Subidas en segundo plano' },
                    { key: 'bluetoothLe' as const, label: 'Bluetooth Mandos', desc: 'Gamepads y audio' },
                  ]
                ).map((mod) => {
                  const enabled = sdkConfig.modules[mod.key];
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() =>
                        updateSdk({
                          modules: { ...sdkConfig.modules, [mod.key]: !enabled },
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        enabled
                          ? 'bg-emerald-500/10 border-emerald-500/40'
                          : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {mod.label}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            enabled ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {enabled ? 'Sí' : 'No'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{mod.desc}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Full Permissions */}
            <section className="pt-6 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    03. Permisos completos de AndroidManifest
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {sdkConfig.permissions.filter((p) => p.enabled).length} de{' '}
                    {sdkConfig.permissions.length} permisos activos
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#090D14] rounded-lg border border-slate-800">
                  {['Todas', 'Hardware', 'Streaming', 'Red y Datos', 'Sistema'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setPermFilter(cat)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                        permFilter === cat
                          ? 'bg-[#1B263B] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-xl bg-[#111827] overflow-hidden">
                {filteredPermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#161F30] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Shield className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-semibold text-slate-100">
                          {perm.name}
                          <span className="text-slate-500 font-sans font-normal ml-2">
                            · {perm.category}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {perm.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePermission(perm.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md shrink-0 transition-colors ${
                        perm.enabled
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-[#090D14] text-slate-400 border border-slate-800'
                      }`}
                    >
                      {perm.enabled ? 'Habilitado' : 'Desactivado'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {subTab === 'ndk' && (
          <div className="max-w-4xl space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#111827] border border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Motor Nativo Android NDK (C / C++ · JNI · CMake)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Compila gráficos Vulkan/OpenGL, audio de baja latencia y físicas de juego directamente en C++.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateNdk({ enabled: !ndkConfig.enabled })}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  ndkConfig.enabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {ndkConfig.enabled ? 'NDK Completo Activo' : 'Activar NDK C/C++'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Versión NDK
                </label>
                <input
                  type="text"
                  value={ndkConfig.ndkVersion}
                  onChange={(e) => updateNdk({ ndkVersion: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Estándar C++
                </label>
                <select
                  value={ndkConfig.cppStandard}
                  onChange={(e) =>
                    updateNdk({
                      cppStandard: e.target.value as AppProject['ndkConfig']['cppStandard'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="C++17">C++17</option>
                  <option value="C++20">C++20</option>
                  <option value="C++23">C++23</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  API Gráfica Nativa
                </label>
                <select
                  value={ndkConfig.graphicsApi}
                  onChange={(e) =>
                    updateNdk({
                      graphicsApi: e.target.value as AppProject['ndkConfig']['graphicsApi'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="Vulkan 1.3">Vulkan 1.3</option>
                  <option value="OpenGL ES 3.2">OpenGL ES 3.2</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Motor de Audio Nativo
                </label>
                <select
                  value={ndkConfig.audioEngine}
                  onChange={(e) =>
                    updateNdk({
                      audioEngine: e.target.value as AppProject['ndkConfig']['audioEngine'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="Oboe C++ Baja Latencia">Oboe C++ Baja Latencia</option>
                  <option value="AAudio Nativo">AAudio Nativo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Optimización del Compilador
                </label>
                <select
                  value={ndkConfig.optimizationLevel}
                  onChange={(e) =>
                    updateNdk({
                      optimizationLevel:
                        e.target.value as AppProject['ndkConfig']['optimizationLevel'],
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                >
                  <option value="-O3 Rendimiento Máximo">-O3 Rendimiento Máximo</option>
                  <option value="-O2 Equilibrado">-O2 Equilibrado</option>
                  <option value="-Os Tamaño Reducido">-Os Tamaño Reducido</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Versión CMake
                </label>
                <input
                  type="text"
                  value={ndkConfig.cmakeVersion}
                  onChange={(e) => updateNdk({ cmakeVersion: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                />
              </div>
            </div>

            {/* Target CPU ABIs */}
            <section className="pt-6 border-t border-slate-800/80">
              <h4 className="text-xs font-semibold text-slate-300 mb-3">
                Arquitecturas de procesador (ABIs nativas)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'] as const).map((abi) => {
                  const active = ndkConfig.abis[abi];
                  return (
                    <button
                      key={abi}
                      type="button"
                      onClick={() =>
                        updateNdk({
                          abis: { ...ndkConfig.abis, [abi]: !active },
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                          : 'bg-[#111827] border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="text-xs font-mono font-semibold">{abi}</div>
                      <div className="text-[11px] mt-0.5 opacity-80">
                        {active ? 'Incluida en APK' : 'Omitida'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* JNI Bridge Exports */}
            <section className="pt-6 border-t border-slate-800/80">
              <h4 className="text-xs font-semibold text-slate-300 mb-2">
                Funciones JNI conectables desde Bloques Visuales
              </h4>
              <p className="text-xs text-slate-400 mb-3">
                Cada función declarada aquí se genera automáticamente en C++ y puede llamarse sin código desde la pestaña Bloques.
              </p>

              <form onSubmit={handleAddJni} className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  value={newJniFn}
                  onChange={(e) => setNewJniFn(e.target.value)}
                  placeholder="Ej. nativeRenderParticleBurst"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Registrar función JNI
                </button>
              </form>

              <div className="divide-y divide-slate-800/70 border border-slate-800 rounded-xl bg-[#111827] overflow-hidden">
                {ndkConfig.jniExports.map((fn) => (
                  <div
                    key={fn}
                    className="flex items-center justify-between px-4 py-2.5 text-xs font-mono"
                  >
                    <span className="text-emerald-300">extern "C" {fn}()</span>
                    {ndkConfig.jniExports.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateNdk({
                            jniExports: ndkConfig.jniExports.filter((f) => f !== fn),
                          })
                        }
                        className="text-slate-500 hover:text-rose-400"
                        title="Quitar función"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {subTab === 'languages' && (
          <div className="max-w-5xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Generación automática en Kotlin, C++, C# y Dart
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tú diseñas con bloques visuales y AndroForge mantiene actualizado el código fuente en todos los lenguajes.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161F30] hover:bg-[#1E2A40] border border-slate-700 text-slate-100 rounded-lg"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar archivo
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0D1320] rounded-lg border border-slate-800 overflow-x-auto">
              {(
                [
                  { id: 'kotlin' as const, label: 'Kotlin (Android SDK)' },
                  { id: 'cpp_ndk' as const, label: 'C++ (NDK / Vulkan)' },
                  { id: 'cmake' as const, label: 'CMakeLists.txt' },
                  { id: 'csharp' as const, label: 'C# (.NET MAUI / Unity)' },
                  { id: 'dart' as const, label: 'Dart (Flutter)' },
                  { id: 'gradle' as const, label: 'Gradle + Manifest' },
                  { id: 'cloud_apk' as const, label: 'Compilador APK Nube (Java/SDK/NDK)' },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCodeTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    codeTab === tab.id
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <pre className="p-5 rounded-xl bg-[#0B101A] border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed max-h-[540px]">
              {activeCode}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

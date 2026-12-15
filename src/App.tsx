/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { FolderPlus, Smartphone, X } from 'lucide-react';
import { INITIAL_PROJECTS, DEFAULT_PERMISSIONS, STUDIO_ASSETS } from './data/presets';
import {
  AppProject,
  LiveBroadcastMode,
  LogicFlow,
  StudioTab,
} from './types/studio';
import { AiCreatorStudio, AiGeneratedPayload } from './components/AiCreatorStudio';
import { DesignStudio } from './components/DesignStudio';
import { BlocksStudio } from './components/BlocksStudio';
import { LiveGamesStudio } from './components/LiveGamesStudio';
import { DatabaseStudio } from './components/DatabaseStudio';
import { SdkNdkStudio } from './components/SdkNdkStudio';
import { AndroidPreview } from './components/AndroidPreview';
import { ExportModal } from './components/ExportModal';
import { StandaloneAppRunner } from './components/StandaloneAppRunner';
import { PWAInstallButton, OfflineIndicator } from './components/PWAInstallButton';

const STORAGE_KEY = 'androforge_studio_projects_v1';

const NAV_ITEMS: Array<{ id: StudioTab; label: string }> = [
  { id: 'ai', label: 'Creador IA' },
  { id: 'design', label: 'Diseño y Bloques' },
  { id: 'live', label: 'Live y Juegos' },
  { id: 'database', label: 'Base de Datos' },
  { id: 'sdk', label: 'SDK y NDK' },
];

function loadInitialProjects(): AppProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppProject[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial templates
  }
  return INITIAL_PROJECTS;
}

export default function App() {
  const [projects, setProjects] = useState<AppProject[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadInitialProjects()[0]?.id || INITIAL_PROJECTS[0].id
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('ai');
  const [designSubTab, setDesignSubTab] = useState<'ui' | 'blocks'>('ui');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [creatingApp, setCreatingApp] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [runningAppId, setRunningAppId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('runApp');
  });

  // Interactive Live Preview Runtime State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [liveScore, setLiveScore] = useState<number>(1250);
  const [floatingGift, setFloatingGift] = useState<string | null>(null);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota errors
    }
  }, [projects]);

  useEffect(() => {
    const onPopState = () => {
      setRunningAppId(new URLSearchParams(window.location.search).get('runApp'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleLaunchStandalone = async (
    targetProject: AppProject
  ): Promise<string | null> => {
    try {
      const res = await fetch('/api/apps/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: targetProject }),
      });
      if (res.ok) {
        const data = (await res.json()) as { id: string; launchPath: string };
        window.history.pushState({}, '', data.launchPath);
        setRunningAppId(data.id);
        return data.launchPath;
      }
    } catch {
      // Fallback to local standalone runner when offline
    }
    const fallbackPath = `/?runApp=${encodeURIComponent(targetProject.id)}`;
    window.history.pushState({}, '', fallbackPath);
    setRunningAppId(targetProject.id);
    return fallbackPath;
  };

  const handleExitStandalone = () => {
    setRunningAppId(null);
    window.history.pushState({}, '', '/');
    document.title = 'AndroForge Studio — Creador Visual de Apps Android';
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const triggerFloatingGift = (giftName: string) => {
    setFloatingGift(null);
    requestAnimationFrame(() => {
      setFloatingGift(giftName);
      setTimeout(() => {
        setFloatingGift((curr) => (curr === giftName ? null : curr));
      }, 2100);
    });
  };

  const updateActiveProject = (updater: (prev: AppProject) => AppProject) => {
    setProjects((list) =>
      list.map((proj) =>
        proj.id === activeProject.id
          ? { ...updater(proj), updatedAt: 'Ahora' }
          : proj
      )
    );
  };

  const handleApplyAiApp = (
    payload: AiGeneratedPayload,
    mode: 'new_app' | 'modify_current'
  ): AppProject => {
    const validScreens =
      payload.screens.length > 0 ? payload.screens : activeProject.screens;
    const validTables =
      payload.databaseTables.length > 0
        ? payload.databaseTables
        : activeProject.databaseTables;
    const validFlows =
      payload.logicFlows.length > 0
        ? payload.logicFlows
        : activeProject.logicFlows;

    const mergedLiveConfig = {
      ...INITIAL_PROJECTS[0].liveConfig,
      ...(mode === 'modify_current' ? activeProject.liveConfig : {}),
      ...(payload.liveConfig || {}),
    };

    const mergedNdkConfig = {
      ...(mode === 'modify_current'
        ? activeProject.ndkConfig
        : INITIAL_PROJECTS[0].ndkConfig),
      enabled:
        typeof payload.ndkEnabled === 'boolean'
          ? payload.ndkEnabled
          : activeProject.ndkConfig.enabled,
      jniExports:
        payload.ndkJniExports && payload.ndkJniExports.length > 0
          ? payload.ndkJniExports
          : activeProject.ndkConfig.jniExports,
    };

    if (mode === 'new_app') {
      const newId = `proj_ai_${Date.now()}`;
      const newProject: AppProject = {
        id: newId,
        name: payload.name || 'App AndroForge IA',
        packageName: payload.packageName || `com.androforge.ai${Date.now() % 1000}`,
        category: payload.category || 'App Android Generada con IA',
        updatedAt: 'Ahora',
        activeScreenId: validScreens[0].id,
        screens: validScreens,
        logicFlows: validFlows,
        databaseTables: validTables,
        liveConfig: mergedLiveConfig,
        sdkConfig: {
          ...INITIAL_PROJECTS[0].sdkConfig,
          permissions: DEFAULT_PERMISSIONS.map((p) => ({ ...p })),
        },
        ndkConfig: mergedNdkConfig,
        enabledLanguages: {
          kotlin: true,
          cpp_ndk: true,
          csharp: true,
          dart: true,
        },
      };
      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(newId);
      setSelectedWidgetId(validScreens[0]?.widgets[0]?.id || null);
      showToast(`App creada por IA: ${newProject.name}`);
      return newProject;
    } else {
      const updatedProject: AppProject = {
        ...activeProject,
        name: payload.name || activeProject.name,
        packageName: payload.packageName || activeProject.packageName,
        category: payload.category || activeProject.category,
        updatedAt: 'Ahora',
        screens: validScreens,
        activeScreenId: validScreens[0].id,
        logicFlows: validFlows,
        databaseTables: validTables,
        liveConfig: mergedLiveConfig,
        ndkConfig: mergedNdkConfig,
      };
      updateActiveProject(() => updatedProject);
      setSelectedWidgetId(validScreens[0]?.widgets[0]?.id || null);
      showToast(`App actualizada por IA: ${updatedProject.name}`);
      return updatedProject;
    }
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAppName.trim();
    if (!trimmed) return;
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'miapp';
    const id = `proj_${Date.now()}`;
    const created: AppProject = {
      id,
      name: trimmed,
      packageName: `com.androforge.${slug}`,
      category: 'Aplicación Android Personalizada',
      updatedAt: 'Ahora',
      activeScreenId: 'scr_inicio',
      enabledLanguages: {
        kotlin: true,
        cpp_ndk: true,
        csharp: true,
        dart: true,
      },
      screens: [
        {
          id: 'scr_inicio',
          name: 'Inicio',
          route: '/inicio',
          backgroundStyle: 'dark',
          widgets: [
            {
              id: `w_${Date.now()}_1`,
              type: 'header',
              label: 'Encabezado Principal',
              title: trimmed,
              subtitle: 'Creada visualmente sin código',
              visible: true,
            },
            {
              id: `w_${Date.now()}_2`,
              type: 'db_list',
              label: 'Lista de Datos',
              title: 'Registros recientes',
              boundTableId: 'tbl_items',
              visible: true,
            },
            {
              id: `w_${Date.now()}_3`,
              type: 'button',
              label: 'Botón Principal',
              title: 'Agregar registro rápido',
              variant: 'primary',
              actionFlowId: 'flow_init',
              visible: true,
            },
          ],
        },
        {
          id: 'scr_live',
          name: 'En Vivo',
          route: '/live',
          backgroundStyle: 'midnight',
          widgets: [
            {
              id: `w_${Date.now()}_4`,
              type: 'live_stage',
              label: 'Escenario Directo',
              title: `Directo de ${trimmed}`,
              imageUrl: STUDIO_ASSETS.gamingArena,
              visible: true,
            },
            {
              id: `w_${Date.now()}_5`,
              type: 'live_chat',
              label: 'Chat en Directo',
              title: 'Chat de sala',
              visible: true,
            },
            {
              id: `w_${Date.now()}_6`,
              type: 'gift_bar',
              label: 'Regalos Live',
              title: 'Regalos',
              visible: true,
            },
          ],
        },
      ],
      logicFlows: [
        {
          id: 'flow_init',
          name: 'Guardar registro desde botón',
          enabled: true,
          trigger: 'on_button_tap',
          triggerSourceLabel: 'Botón Principal',
          actions: [
            {
              id: 'act_init_1',
              type: 'insert_db_row',
              tableId: 'tbl_items',
              message: 'Nuevo registro',
            },
            {
              id: 'act_init_2',
              type: 'show_toast',
              message: 'Registro añadido a la base de datos',
            },
          ],
        },
      ],
      databaseTables: [
        {
          id: 'tbl_items',
          name: 'elementos',
          description: 'Datos principales de tu nueva aplicación Android.',
          columns: [
            { id: 'c1', name: 'titulo', type: 'texto', required: true },
            { id: 'c2', name: 'categoria', type: 'texto' },
            { id: 'c3', name: 'puntos', type: 'numero' },
          ],
          rows: [
            {
              id: 'r1',
              values: { titulo: 'Elemento inicial', categoria: 'General', puntos: 100 },
            },
          ],
        },
      ],
      liveConfig: {
        ...INITIAL_PROJECTS[0].liveConfig,
        streamTitle: `Directo de ${trimmed}`,
      },
      sdkConfig: {
        ...INITIAL_PROJECTS[0].sdkConfig,
        permissions: DEFAULT_PERMISSIONS.map((p) => ({ ...p })),
      },
      ndkConfig: {
        ...INITIAL_PROJECTS[0].ndkConfig,
      },
    };

    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(id);
    setNewAppName('');
    setCreatingApp(false);
    setActiveTab('design');
  };

  const executeFlow = (flow: LogicFlow) => {
    if (!flow.enabled) return;

    flow.actions.forEach((action) => {
      switch (action.type) {
        case 'navigate_screen':
          if (action.targetScreenId) {
            updateActiveProject((prev) => ({
              ...prev,
              activeScreenId: action.targetScreenId || prev.activeScreenId,
            }));
          }
          break;
        case 'toggle_live_broadcast':
          updateActiveProject((prev) => ({
            ...prev,
            liveConfig: {
              ...prev.liveConfig,
              isBroadcasting: !prev.liveConfig.isBroadcasting,
            },
          }));
          if (action.message) showToast(action.message);
          break;
        case 'send_gift_effect':
          triggerFloatingGift(action.giftName || 'Corona Dorada');
          break;
        case 'insert_db_row':
          if (action.tableId) {
            updateActiveProject((prev) => ({
              ...prev,
              databaseTables: prev.databaseTables.map((t) => {
                if (t.id !== action.tableId) return t;
                const values: Record<string, string | number | boolean> = {};
                t.columns.forEach((col, idx) => {
                  if (col.type === 'numero') {
                    values[col.name] = Math.floor(100 + Math.random() * 900);
                  } else if (col.type === 'booleano') {
                    values[col.name] = true;
                  } else {
                    values[col.name] =
                      idx === 0
                        ? action.message || `Registro #${t.rows.length + 1}`
                        : 'Desde bloque visual';
                  }
                });
                return {
                  ...t,
                  rows: [{ id: `row_${Date.now()}`, values }, ...t.rows],
                };
              }),
            }));
          }
          break;
        case 'call_ndk_native':
          showToast(`NDK C++ ejecutado: ${action.ndkFunction || 'nativeCall()'}`);
          break;
        case 'increment_metric':
          setLiveScore((s) => s + (action.delta ?? 100));
          break;
        case 'show_toast':
          if (action.message) showToast(action.message);
          break;
      }
    });
  };

  const handleSendGift = (giftName: string, coins: number) => {
    triggerFloatingGift(`${giftName} (+${coins})`);
    setLiveScore((s) => s + coins);

    const giftsTable = activeProject.databaseTables.find((t) =>
      t.name.toLowerCase().includes('regalo')
    );
    if (giftsTable) {
      updateActiveProject((prev) => ({
        ...prev,
        databaseTables: prev.databaseTables.map((t) =>
          t.id === giftsTable.id
            ? {
                ...t,
                rows: [
                  {
                    id: `gr_${Date.now()}`,
                    values: {
                      usuario: '@tú',
                      regalo: giftName,
                      monedas: coins,
                      sala: prev.liveConfig.streamTitle,
                    },
                  },
                  ...t.rows,
                ],
              }
            : t
        ),
      }));
    }
  };

  const handleGamepadAction = (btn: string) => {
    const padFlow = activeProject.logicFlows.find(
      (f) => f.enabled && f.trigger === 'on_gamepad_press'
    );
    if ((btn === 'A' || btn === 'TURBO') && padFlow) {
      executeFlow(padFlow);
    } else {
      setLiveScore((s) => s + 25);
      showToast(`Gamepad Android · Acción ${btn}`);
    }
  };

  const handleJumpToLivePreview = (mode: LiveBroadcastMode) => {
    const targetScreen =
      mode === 'tiktok_feed'
        ? activeProject.screens.find((s) =>
            s.widgets.some((w) => w.type === 'tik_feed')
          )
        : activeProject.screens.find((s) =>
            s.widgets.some((w) => w.type === 'live_stage')
          );

    if (targetScreen) {
      updateActiveProject((prev) => ({
        ...prev,
        activeScreenId: targetScreen.id,
      }));
    }
  };

  if (runningAppId) {
    return (
      <StandaloneAppRunner
        appId={runningAppId}
        initialProject={projects.find((p) => p.id === runningAppId) || null}
        onExitToStudio={handleExitStandalone}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#090D14] text-slate-100 overflow-hidden">
      {/* Top Bar Contract: Strictly 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 h-14 border-b border-slate-800/90 bg-[#0B1019] shrink-0">
        {/* Zone 1: Single-line wordmark */}
        <div className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          AndroForge
        </div>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Módulos del estudio"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-emerald-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-500" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Instalar / APK
          </button>
        </div>
      </header>

      {/* Workspace Project Context Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-2.5 border-b border-slate-800/80 bg-[#0D131F] shrink-0">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <label
            className="text-xs text-slate-400 whitespace-nowrap"
            htmlFor="project-select"
          >
            Proyecto activo
          </label>
          <select
            id="project-select"
            value={activeProject.id}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              setSelectedWidgetId(null);
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-[#131C2E] border border-slate-700/80 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {creatingApp ? (
            <form onSubmit={handleCreateProject} className="flex items-center gap-2">
              <input
                type="text"
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                placeholder="Nombre de tu nueva app..."
                autoFocus
                className="px-3 py-1.5 text-xs bg-[#090D14] border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap"
              >
                Crear app
              </button>
              <button
                type="button"
                onClick={() => setCreatingApp(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreatingApp(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#131C2E] hover:bg-[#1B2740] border border-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
              Nueva app
            </button>
          )}
        </div>

        {/* Clean unboxed metadata + instant install + mobile preview toggle */}
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <div className="hidden xl:flex items-center gap-2 font-mono tabular-nums">
            <span>{activeProject.packageName}</span>
            <span aria-hidden="true">·</span>
            <span>SDK {activeProject.sdkConfig.compileSdk}</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeProject.ndkConfig.enabled
                ? `NDK ${activeProject.ndkConfig.cppStandard}`
                : 'Solo SDK'}
            </span>
          </div>

          <PWAInstallButton
            label="Instalar app"
            appTitle={activeProject.name}
            compact
          />

          <button
            type="button"
            onClick={() => setMobilePreviewOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Ver móvil
          </button>
        </div>
      </div>

      {/* Main Split Body: Active Module Workspace + Persistent Live Android Preview */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <main className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
          {activeTab === 'ai' && (
            <AiCreatorStudio
              project={activeProject}
              onApplyAiApp={handleApplyAiApp}
              onNavigateTab={setActiveTab}
              onOpenExportModal={() => setExportOpen(true)}
              onLaunchStandalone={handleLaunchStandalone}
            />
          )}

          {activeTab === 'design' && (
            <div className="flex flex-col h-full min-h-0">
              <div className="flex items-center justify-between px-6 py-2.5 border-b border-slate-800/80 bg-[#0B1019] shrink-0">
                <div className="flex items-center gap-1 p-1 bg-[#090D14] rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setDesignSubTab('ui')}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      designSubTab === 'ui'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    Diseño de Pantallas UI
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesignSubTab('blocks')}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      designSubTab === 'blocks'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    Bloques Visuales sin Código
                  </button>
                </div>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  {activeProject.screens.length} pantallas · {activeProject.logicFlows.length} flujos
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden">
                {designSubTab === 'ui' ? (
                  <DesignStudio
                    project={activeProject}
                    onUpdateProject={updateActiveProject}
                    selectedWidgetId={selectedWidgetId}
                    onSelectWidget={setSelectedWidgetId}
                  />
                ) : (
                  <BlocksStudio
                    project={activeProject}
                    onUpdateProject={updateActiveProject}
                    onExecuteFlow={executeFlow}
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === 'live' && (
            <LiveGamesStudio
              project={activeProject}
              onUpdateProject={updateActiveProject}
              onJumpToLivePreview={handleJumpToLivePreview}
            />
          )}

          {activeTab === 'database' && (
            <DatabaseStudio
              project={activeProject}
              onUpdateProject={updateActiveProject}
            />
          )}

          {activeTab === 'sdk' && (
            <SdkNdkStudio
              project={activeProject}
              onUpdateProject={updateActiveProject}
              onOpenExportModal={() => setExportOpen(true)}
            />
          )}
        </main>

        {/* Desktop Persistent Live Android Device Preview */}
        <div className="hidden lg:block w-[372px] shrink-0 h-full">
          <AndroidPreview
            project={activeProject}
            onUpdateProject={updateActiveProject}
            onExecuteFlow={executeFlow}
            toastMessage={toastMessage}
            liveScore={liveScore}
            floatingGift={floatingGift}
            onSendGift={handleSendGift}
            onGamepadAction={handleGamepadAction}
          />
        </div>
      </div>

      {/* Mobile / Tablet Slide-over Android Preview */}
      {mobilePreviewOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/75 flex justify-end"
          onClick={() => setMobilePreviewOpen(false)}
        >
          <div
            className="relative w-full max-w-[380px] h-full bg-[#0C111B]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobilePreviewOpen(false)}
              className="absolute top-4 right-4 z-30 p-2 rounded-lg bg-slate-800 text-slate-200"
              aria-label="Cerrar vista previa"
            >
              <X className="w-4 h-4" />
            </button>
            <AndroidPreview
              project={activeProject}
              onUpdateProject={updateActiveProject}
              onExecuteFlow={executeFlow}
              toastMessage={toastMessage}
              liveScore={liveScore}
              floatingGift={floatingGift}
              onSendGift={handleSendGift}
              onGamepadAction={handleGamepadAction}
            />
          </div>
        </div>
      )}

      {/* Instant Install + APK + Multi-Language Export Modal */}
      <ExportModal
        project={activeProject}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onLaunchStandalone={handleLaunchStandalone}
      />

      {/* Offline status indicator for PWA support */}
      <OfflineIndicator />
    </div>
  );
}

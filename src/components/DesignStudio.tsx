import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Database,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  MessageSquare,
  Plus,
  Radio,
  SquareMousePointer,
  Trash2,
  Type,
  Video,
} from 'lucide-react';
import { AppProject, AppScreen, UIWidget, WidgetType } from '../types/studio';
import { STUDIO_ASSETS } from '../data/presets';

interface DesignStudioProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
  selectedWidgetId: string | null;
  onSelectWidget: (id: string | null) => void;
}

interface PaletteItem {
  type: WidgetType;
  label: string;
  description: string;
  group: 'Básicos' | 'Base de Datos' | 'TikLive y Juegos';
  icon: React.ComponentType<{ className?: string }>;
  defaultTitle: string;
  defaultSubtitle?: string;
}

const WIDGET_PALETTE: PaletteItem[] = [
  {
    type: 'header',
    label: 'Encabezado',
    description: 'Título superior de pantalla',
    group: 'Básicos',
    icon: LayoutTemplate,
    defaultTitle: 'Mi Pantalla Android',
    defaultSubtitle: 'Subtítulo descriptivo',
  },
  {
    type: 'hero_banner',
    label: 'Banner con Imagen',
    description: 'Tarjeta destacada visual',
    group: 'Básicos',
    icon: ImageIcon,
    defaultTitle: 'Destacado del día',
    defaultSubtitle: 'Toca para abrir detalle',
  },
  {
    type: 'text_block',
    label: 'Bloque de Texto',
    description: 'Párrafo o anuncio',
    group: 'Básicos',
    icon: Type,
    defaultTitle: 'Información importante',
    defaultSubtitle: 'Edita este texto desde propiedades sin tocar código.',
  },
  {
    type: 'button',
    label: 'Botón de Acción',
    description: 'Ejecuta un flujo de bloques',
    group: 'Básicos',
    icon: SquareMousePointer,
    defaultTitle: 'Continuar',
  },
  {
    type: 'input_field',
    label: 'Campo de Entrada',
    description: 'Captura texto del usuario',
    group: 'Básicos',
    icon: Type,
    defaultTitle: 'Nombre de usuario',
    defaultSubtitle: 'Escribe aquí...',
  },
  {
    type: 'db_list',
    label: 'Lista de Base de Datos',
    description: 'Muestra registros en vivo',
    group: 'Base de Datos',
    icon: Database,
    defaultTitle: 'Registros guardados',
  },
  {
    type: 'metrics_row',
    label: 'Fila de Métricas',
    description: 'Contadores de sala y puntos',
    group: 'Base de Datos',
    icon: Layers,
    defaultTitle: 'Resumen en vivo',
  },
  {
    type: 'tik_feed',
    label: 'Feed Vertical tipo TikTok',
    description: 'Videos cortos deslizables 9:16',
    group: 'TikLive y Juegos',
    icon: Video,
    defaultTitle: 'Para ti · En Vivo',
  },
  {
    type: 'live_stage',
    label: 'Escenario Live / Juego',
    description: 'Transmisión RTMP/WebRTC',
    group: 'TikLive y Juegos',
    icon: Radio,
    defaultTitle: 'Directo Gaming 60fps',
    defaultSubtitle: 'Captura nativa NDK Vulkan',
  },
  {
    type: 'game_hud',
    label: 'HUD y Gamepad Táctil',
    description: 'Controles para juegos Android',
    group: 'TikLive y Juegos',
    icon: Gamepad2,
    defaultTitle: 'Mando táctil en pantalla',
  },
  {
    type: 'live_chat',
    label: 'Chat en Directo',
    description: 'Mensajes de espectadores',
    group: 'TikLive y Juegos',
    icon: MessageSquare,
    defaultTitle: 'Chat de la sala',
  },
  {
    type: 'gift_bar',
    label: 'Barra de Regalos Live',
    description: 'Envío de regalos con efecto',
    group: 'TikLive y Juegos',
    icon: Gift,
    defaultTitle: 'Regalos en vivo',
  },
];

const GROUPS: Array<PaletteItem['group']> = ['Básicos', 'Base de Datos', 'TikLive y Juegos'];

export const DesignStudio: React.FC<DesignStudioProps> = ({
  project,
  onUpdateProject,
  selectedWidgetId,
  onSelectWidget,
}) => {
  const [newScreenName, setNewScreenName] = useState('');
  const [addingScreen, setAddingScreen] = useState(false);

  const activeScreen: AppScreen =
    project.screens.find((s) => s.id === project.activeScreenId) || project.screens[0];

  const selectedWidget =
    activeScreen?.widgets.find((w) => w.id === selectedWidgetId) ||
    activeScreen?.widgets[0] ||
    null;

  const handleAddScreen = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newScreenName.trim();
    if (!trimmed) return;
    const id = `scr_${Date.now()}`;
    const route = `/${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    onUpdateProject((prev) => ({
      ...prev,
      activeScreenId: id,
      screens: [
        ...prev.screens,
        {
          id,
          name: trimmed,
          route,
          backgroundStyle: 'dark',
          widgets: [
            {
              id: `w_${Date.now()}`,
              type: 'header',
              label: 'Encabezado',
              title: trimmed,
              subtitle: 'Nueva pantalla creada visualmente',
              visible: true,
            },
          ],
        },
      ],
    }));
    setNewScreenName('');
    setAddingScreen(false);
  };

  const handleDeleteScreen = (screenId: string) => {
    if (project.screens.length <= 1) return;
    onUpdateProject((prev) => {
      const remaining = prev.screens.filter((s) => s.id !== screenId);
      return {
        ...prev,
        screens: remaining,
        activeScreenId:
          prev.activeScreenId === screenId ? remaining[0].id : prev.activeScreenId,
      };
    });
  };

  const handleAddWidget = (item: PaletteItem) => {
    const newWidget: UIWidget = {
      id: `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type: item.type,
      label: item.label,
      title: item.defaultTitle,
      subtitle: item.defaultSubtitle,
      imageUrl:
        item.type === 'hero_banner'
          ? STUDIO_ASSETS.headsetPro
          : item.type === 'live_stage'
            ? STUDIO_ASSETS.gamingArena
            : undefined,
      boundTableId:
        item.type === 'db_list' ? project.databaseTables[0]?.id : undefined,
      actionFlowId:
        item.type === 'button' ? project.logicFlows[0]?.id : undefined,
      placeholder: item.type === 'input_field' ? 'Escribe aquí...' : undefined,
      variant: item.type === 'button' ? 'primary' : undefined,
      visible: true,
    };

    onUpdateProject((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id ? { ...s, widgets: [...s.widgets, newWidget] } : s
      ),
    }));
    onSelectWidget(newWidget.id);
  };

  const updateWidget = (widgetId: string, patch: Partial<UIWidget>) => {
    onUpdateProject((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id
          ? {
              ...s,
              widgets: s.widgets.map((w) => (w.id === widgetId ? { ...w, ...patch } : w)),
            }
          : s
      ),
    }));
  };

  const moveWidget = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= activeScreen.widgets.length) return;
    onUpdateProject((prev) => ({
      ...prev,
      screens: prev.screens.map((s) => {
        if (s.id !== activeScreen.id) return s;
        const copy = [...s.widgets];
        const [moved] = copy.splice(index, 1);
        copy.splice(targetIndex, 0, moved);
        return { ...s, widgets: copy };
      }),
    }));
  };

  const duplicateWidget = (widget: UIWidget) => {
    const clone: UIWidget = {
      ...widget,
      id: `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      label: `${widget.label} (copia)`,
    };
    onUpdateProject((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id ? { ...s, widgets: [...s.widgets, clone] } : s
      ),
    }));
    onSelectWidget(clone.id);
  };

  const removeWidget = (widgetId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id
          ? { ...s, widgets: s.widgets.filter((w) => w.id !== widgetId) }
          : s
      ),
    }));
    if (selectedWidgetId === widgetId) {
      onSelectWidget(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Screen Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420]">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-medium text-slate-400 mr-2 whitespace-nowrap">
            Pantallas de la app
          </span>
          <div className="flex items-center gap-1 p-1 bg-[#090D14] rounded-lg border border-slate-800">
            {project.screens.map((screen) => {
              const isActive = screen.id === activeScreen.id;
              return (
                <button
                  key={screen.id}
                  type="button"
                  onClick={() => {
                    onUpdateProject((prev) => ({ ...prev, activeScreenId: screen.id }));
                    onSelectWidget(screen.widgets[0]?.id || null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {screen.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {addingScreen ? (
            <form onSubmit={handleAddScreen} className="flex items-center gap-2">
              <input
                type="text"
                value={newScreenName}
                onChange={(e) => setNewScreenName(e.target.value)}
                placeholder="Ej. Perfil o Tienda"
                autoFocus
                className="px-3 py-1.5 text-xs bg-[#090D14] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-md whitespace-nowrap"
              >
                Crear
              </button>
              <button
                type="button"
                onClick={() => setAddingScreen(false)}
                className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingScreen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#161F30] hover:bg-[#1E2A40] border border-slate-700/80 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva pantalla
            </button>
          )}
        </div>
      </div>

      {/* 3 Clearly Separated Columns: Palette | Layers | Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 flex-1 min-h-0 overflow-y-auto xl:overflow-hidden">
        {/* Column 1: Visual Component Palette */}
        <section className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-slate-800/80 p-5 overflow-y-auto">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-100">
              1. Catálogo de Componentes
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Pulsa cualquier módulo para insertarlo en «{activeScreen.name}».
            </p>
          </div>

          <div className="space-y-6">
            {GROUPS.map((group) => (
              <div key={group}>
                <div className="text-xs font-medium text-slate-400 pb-2 mb-2.5 border-b border-slate-800/70">
                  {group}
                </div>
                <div className="space-y-1.5">
                  {WIDGET_PALETTE.filter((item) => item.group === group).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => handleAddWidget(item)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#111827] hover:bg-[#182235] border border-slate-800/90 hover:border-emerald-500/40 text-left transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-md bg-[#0B101B] border border-slate-800 flex items-center justify-center shrink-0 text-emerald-400">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {item.description}
                            </div>
                          </div>
                        </div>
                        <Plus className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Column 2: Active Screen Structure / Layers */}
        <section className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-slate-800/80 p-5 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                2. Estructura de Pantalla
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {activeScreen.widgets.length} componentes · Ruta {activeScreen.route}
              </p>
            </div>
            {project.screens.length > 1 && (
              <button
                type="button"
                onClick={() => handleDeleteScreen(activeScreen.id)}
                className="text-xs text-slate-400 hover:text-rose-400 transition-colors"
                title="Eliminar esta pantalla"
              >
                Eliminar pantalla
              </button>
            )}
          </div>

          <div className="mb-4 pb-4 border-b border-slate-800/70">
            <label className="block text-xs text-slate-400 mb-1.5">
              Fondo de pantalla
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#090D14] rounded-lg border border-slate-800">
              {(
                [
                  { id: 'midnight', label: 'Negro OLED' },
                  { id: 'dark', label: 'Pizarra' },
                  { id: 'light', label: 'Claro' },
                ] as const
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      screens: prev.screens.map((s) =>
                        s.id === activeScreen.id ? { ...s, backgroundStyle: bg.id } : s
                      ),
                    }))
                  }
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    activeScreen.backgroundStyle === bg.id
                      ? 'bg-[#1D273B] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>

          {activeScreen.widgets.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-slate-800 rounded-lg">
              <p className="text-sm text-slate-300 font-medium">Pantalla vacía</p>
              <p className="text-xs text-slate-400 mt-1">
                Añade componentes desde el catálogo de la izquierda para verlos al instante en la vista previa Android.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeScreen.widgets.map((widget, idx) => {
                const isSelected = selectedWidget?.id === widget.id;
                return (
                  <div
                    key={widget.id}
                    onClick={() => onSelectWidget(widget.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#152235] border-emerald-500/50'
                        : 'bg-[#111827] border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {widget.label}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {widget.title || widget.type}
                          {!widget.visible ? ' · Oculto' : ''}
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveWidget(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          title="Subir"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveWidget(idx, 1)}
                          disabled={idx === activeScreen.widgets.length - 1}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          title="Bajar"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateWidget(widget.id, { visible: !widget.visible })}
                          className="p-1 text-slate-400 hover:text-white"
                          title={widget.visible ? 'Ocultar' : 'Mostrar'}
                        >
                          {widget.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateWidget(widget)}
                          className="p-1 text-slate-400 hover:text-white"
                          title="Duplicar"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeWidget(widget.id)}
                          className="p-1 text-slate-400 hover:text-rose-400"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Column 3: Selected Component Inspector */}
        <section className="xl:col-span-4 p-5 overflow-y-auto">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-100">
              3. Propiedades Visuales
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Ajusta textos, conexiones a datos y acciones sin escribir código.
            </p>
          </div>

          {!selectedWidget ? (
            <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-lg text-xs text-slate-400">
              Selecciona un componente de la lista central para editar sus propiedades.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Nombre interno
                </label>
                <input
                  type="text"
                  value={selectedWidget.label}
                  onChange={(e) =>
                    updateWidget(selectedWidget.id, { label: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Texto principal / Título
                </label>
                <input
                  type="text"
                  value={selectedWidget.title || ''}
                  onChange={(e) =>
                    updateWidget(selectedWidget.id, { title: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Subtítulo o descripción
                </label>
                <textarea
                  rows={2}
                  value={selectedWidget.subtitle || ''}
                  onChange={(e) =>
                    updateWidget(selectedWidget.id, { subtitle: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              {selectedWidget.type === 'button' && (
                <>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Estilo de botón
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#090D14] rounded-lg border border-slate-800">
                      {(
                        [
                          { id: 'primary', label: 'Principal' },
                          { id: 'secondary', label: 'Suave' },
                          { id: 'outline', label: 'Borde' },
                        ] as const
                      ).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => updateWidget(selectedWidget.id, { variant: v.id })}
                          className={`py-1.5 text-xs font-medium rounded-md ${
                            (selectedWidget.variant || 'primary') === v.id
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Flujo de bloques al pulsar
                    </label>
                    <select
                      value={selectedWidget.actionFlowId || ''}
                      onChange={(e) =>
                        updateWidget(selectedWidget.id, { actionFlowId: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">Sin flujo asignado</option>
                      {project.logicFlows.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {selectedWidget.type === 'db_list' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Tabla de Base de Datos conectada
                  </label>
                  <select
                    value={selectedWidget.boundTableId || ''}
                    onChange={(e) =>
                      updateWidget(selectedWidget.id, { boundTableId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    {project.databaseTables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.rows.length} registros)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(selectedWidget.type === 'hero_banner' ||
                selectedWidget.type === 'live_stage') && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Imagen visual del módulo
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'Arena Gaming', url: STUDIO_ASSETS.gamingArena },
                      { label: 'Estudio Música', url: STUDIO_ASSETS.creatorMusic },
                      { label: 'Skate Urbano', url: STUDIO_ASSETS.streetSkate },
                      { label: 'Audífonos Pro', url: STUDIO_ASSETS.headsetPro },
                    ].map((img) => (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => updateWidget(selectedWidget.id, { imageUrl: img.url })}
                        className={`p-2 text-xs rounded-lg border text-left transition-colors ${
                          selectedWidget.imageUrl === img.url
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                            : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {img.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>Visible en app</span>
                <button
                  type="button"
                  onClick={() =>
                    updateWidget(selectedWidget.id, { visible: !selectedWidget.visible })
                  }
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    selectedWidget.visible
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {selectedWidget.visible ? 'Sí, visible' : 'Oculto'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Database,
  Gift,
  Navigation,
  Play,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  AppProject,
  BlockActionType,
  BlockTriggerType,
  LogicAction,
  LogicFlow,
} from '../types/studio';

interface BlocksStudioProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
  onExecuteFlow: (flow: LogicFlow) => void;
}

const TRIGGER_LABELS: Record<BlockTriggerType, string> = {
  on_button_tap: 'Al pulsar un botón',
  on_screen_load: 'Al abrir la pantalla',
  on_live_start: 'Al iniciar un directo en vivo',
  on_gift_received: 'Al recibir un regalo en directo',
  on_db_record_added: 'Al guardar en la base de datos',
  on_gamepad_press: 'Al pulsar un botón del Gamepad',
};

const ACTION_OPTIONS: Array<{
  type: BlockActionType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    type: 'navigate_screen',
    label: 'Cambiar de pantalla',
    description: 'Abre otra vista de la aplicación',
    icon: Navigation,
  },
  {
    type: 'show_toast',
    label: 'Mostrar aviso Android',
    description: 'Notificación breve en pantalla',
    icon: Sparkles,
  },
  {
    type: 'insert_db_row',
    label: 'Guardar en Base de Datos',
    description: 'Inserta un registro automáticamente',
    icon: Database,
  },
  {
    type: 'toggle_live_broadcast',
    label: 'Activar / Pausar Directo',
    description: 'Controla transmisión RTMP/WebRTC',
    icon: Radio,
  },
  {
    type: 'send_gift_effect',
    label: 'Lanzar efecto de Regalo',
    description: 'Animación flotante en el Live',
    icon: Gift,
  },
  {
    type: 'call_ndk_native',
    label: 'Ejecutar función NDK C++',
    description: 'Llama código nativo Vulkan / Oboe',
    icon: Cpu,
  },
  {
    type: 'increment_metric',
    label: 'Sumar puntos o contador',
    description: 'Actualiza marcador en vivo',
    icon: Zap,
  },
];

export const BlocksStudio: React.FC<BlocksStudioProps> = ({
  project,
  onUpdateProject,
  onExecuteFlow,
}) => {
  const [selectedFlowId, setSelectedFlowId] = useState<string>(
    project.logicFlows[0]?.id || ''
  );

  const selectedFlow =
    project.logicFlows.find((f) => f.id === selectedFlowId) ||
    project.logicFlows[0] ||
    null;

  const updateFlow = (flowId: string, updater: (flow: LogicFlow) => LogicFlow) => {
    onUpdateProject((prev) => ({
      ...prev,
      logicFlows: prev.logicFlows.map((f) => (f.id === flowId ? updater(f) : f)),
    }));
  };

  const handleCreateFlow = () => {
    const id = `flow_${Date.now()}`;
    const newFlow: LogicFlow = {
      id,
      name: `Nuevo flujo visual ${project.logicFlows.length + 1}`,
      enabled: true,
      trigger: 'on_button_tap',
      triggerSourceLabel: 'Botón principal',
      actions: [
        {
          id: `act_${Date.now()}`,
          type: 'show_toast',
          message: 'Acción visual ejecutada sin código',
        },
      ],
    };
    onUpdateProject((prev) => ({
      ...prev,
      logicFlows: [...prev.logicFlows, newFlow],
    }));
    setSelectedFlowId(id);
  };

  const handleDeleteFlow = (flowId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      logicFlows: prev.logicFlows.filter((f) => f.id !== flowId),
    }));
  };

  const handleAddAction = (type: BlockActionType) => {
    if (!selectedFlow) return;
    const newAction: LogicAction = {
      id: `act_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      targetScreenId:
        type === 'navigate_screen' ? project.screens[0]?.id : undefined,
      tableId:
        type === 'insert_db_row' ? project.databaseTables[0]?.id : undefined,
      message:
        type === 'show_toast'
          ? 'Operación completada'
          : type === 'toggle_live_broadcast'
            ? 'Estado de transmisión actualizado'
            : undefined,
      giftName: type === 'send_gift_effect' ? 'Cohete Turbo' : undefined,
      ndkFunction:
        type === 'call_ndk_native'
          ? project.ndkConfig.jniExports[0] || 'nativeStartVulkanCapture()'
          : undefined,
      metricKey: type === 'increment_metric' ? 'puntaje' : undefined,
      delta: type === 'increment_metric' ? 100 : undefined,
    };

    updateFlow(selectedFlow.id, (flow) => ({
      ...flow,
      actions: [...flow.actions, newAction],
    }));
  };

  const updateAction = (actionId: string, patch: Partial<LogicAction>) => {
    if (!selectedFlow) return;
    updateFlow(selectedFlow.id, (flow) => ({
      ...flow,
      actions: flow.actions.map((a) => (a.id === actionId ? { ...a, ...patch } : a)),
    }));
  };

  const removeAction = (actionId: string) => {
    if (!selectedFlow) return;
    updateFlow(selectedFlow.id, (flow) => ({
      ...flow,
      actions: flow.actions.filter((a) => a.id !== actionId),
    }));
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420]">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Programación Visual por Bloques
          </h2>
          <p className="text-xs text-slate-400">
            Conecta eventos, base de datos, directos y llamadas NDK sin escribir código con letras.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateFlow}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo flujo visual
        </button>
      </div>

      {/* Separated 2-column layout: Flow List | Block Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* Left: Flows list */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800/80 p-5 overflow-y-auto">
          <div className="text-xs font-medium text-slate-400 mb-3">
            Flujos del proyecto ({project.logicFlows.length})
          </div>
          <div className="space-y-2">
            {project.logicFlows.map((flow) => {
              const active = selectedFlow?.id === flow.id;
              return (
                <div
                  key={flow.id}
                  onClick={() => setSelectedFlowId(flow.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#152235] border-emerald-500/50'
                      : 'bg-[#111827] border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {flow.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {TRIGGER_LABELS[flow.trigger]} · {flow.actions.length} acciones
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExecuteFlow(flow);
                      }}
                      className="p-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 shrink-0"
                      title="Probar flujo en la vista previa"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right: Visual Block Pipeline */}
        <section className="lg:col-span-8 p-6 overflow-y-auto">
          {!selectedFlow ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-lg">
              <p className="text-sm text-slate-300">No hay flujos seleccionados</p>
              <button
                type="button"
                onClick={handleCreateFlow}
                className="mt-3 px-4 py-2 text-xs font-medium bg-emerald-600 text-white rounded-lg"
              >
                Crear primer flujo
              </button>
            </div>
          ) : (
            <div className="max-w-2xl space-y-6">
              {/* Top row: Flow name + Run test + Delete */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                <input
                  type="text"
                  value={selectedFlow.name}
                  onChange={(e) =>
                    updateFlow(selectedFlow.id, (f) => ({ ...f, name: e.target.value }))
                  }
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm font-semibold bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onExecuteFlow(selectedFlow)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Probar en Vista Previa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFlow(selectedFlow.id)}
                    className="p-2 text-slate-400 hover:text-rose-400 bg-[#111827] border border-slate-800 rounded-lg"
                    title="Eliminar flujo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Step 1: Event Trigger Block */}
              <div className="p-4 rounded-xl bg-[#111827] border border-slate-800">
                <div className="text-xs font-semibold text-emerald-400 mb-3">
                  Paso 1 · Cuando ocurra este evento
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Tipo de evento
                    </label>
                    <select
                      value={selectedFlow.trigger}
                      onChange={(e) =>
                        updateFlow(selectedFlow.id, (f) => ({
                          ...f,
                          trigger: e.target.value as BlockTriggerType,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {Object.entries(TRIGGER_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Origen del evento
                    </label>
                    <input
                      type="text"
                      value={selectedFlow.triggerSourceLabel}
                      onChange={(e) =>
                        updateFlow(selectedFlow.id, (f) => ({
                          ...f,
                          triggerSourceLabel: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Optional Condition */}
              <div className="p-4 rounded-xl bg-[#111827] border border-slate-800">
                <div className="text-xs font-semibold text-amber-400 mb-2">
                  Paso 2 · Condición visual (opcional)
                </div>
                <input
                  type="text"
                  value={selectedFlow.conditionLabel || ''}
                  onChange={(e) =>
                    updateFlow(selectedFlow.id, (f) => ({
                      ...f,
                      conditionLabel: e.target.value,
                    }))
                  }
                  placeholder="Ej. Si el usuario tiene cámara activa o monedas > 0"
                  className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Step 3: Action Chain */}
              <div>
                <div className="text-xs font-semibold text-sky-400 mb-3">
                  Paso 3 · Acciones en secuencia ({selectedFlow.actions.length})
                </div>

                <div className="space-y-3">
                  {selectedFlow.actions.map((action, index) => {
                    const meta = ACTION_OPTIONS.find((a) => a.type === action.type);
                    const Icon = meta?.icon || ArrowRight;
                    return (
                      <div
                        key={action.id}
                        className="p-4 rounded-xl bg-[#111827] border border-slate-800 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-mono text-slate-500 tabular-nums">
                              0{index + 1}.
                            </span>
                            <Icon className="w-4 h-4 text-sky-400" />
                            <span className="text-xs font-semibold text-slate-100">
                              {meta?.label || action.type}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeAction(action.id)}
                            className="p-1 text-slate-500 hover:text-rose-400"
                            title="Quitar acción"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {action.type === 'navigate_screen' && (
                          <select
                            value={action.targetScreenId || ''}
                            onChange={(e) =>
                              updateAction(action.id, { targetScreenId: e.target.value })
                            }
                            className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                          >
                            {project.screens.map((s) => (
                              <option key={s.id} value={s.id}>
                                Ir a pantalla: {s.name} ({s.route})
                              </option>
                            ))}
                          </select>
                        )}

                        {action.type === 'insert_db_row' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <select
                              value={action.tableId || ''}
                              onChange={(e) =>
                                updateAction(action.id, { tableId: e.target.value })
                              }
                              className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                            >
                              {project.databaseTables.map((t) => (
                                <option key={t.id} value={t.id}>
                                  Tabla: {t.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={action.message || ''}
                              onChange={(e) =>
                                updateAction(action.id, { message: e.target.value })
                              }
                              placeholder="Etiqueta del registro"
                              className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                            />
                          </div>
                        )}

                        {(action.type === 'show_toast' ||
                          action.type === 'toggle_live_broadcast') && (
                          <input
                            type="text"
                            value={action.message || ''}
                            onChange={(e) =>
                              updateAction(action.id, { message: e.target.value })
                            }
                            placeholder="Mensaje visible en la app Android"
                            className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                          />
                        )}

                        {action.type === 'send_gift_effect' && (
                          <select
                            value={action.giftName || 'Corona'}
                            onChange={(e) =>
                              updateAction(action.id, { giftName: e.target.value })
                            }
                            className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                          >
                            {project.liveConfig.gifts.map((g) => (
                              <option key={g.id} value={g.name}>
                                Regalo animado: {g.name} ({g.coins} monedas)
                              </option>
                            ))}
                          </select>
                        )}

                        {action.type === 'call_ndk_native' && (
                          <select
                            value={action.ndkFunction || ''}
                            onChange={(e) =>
                              updateAction(action.id, { ndkFunction: e.target.value })
                            }
                            className="w-full px-3 py-2 text-xs font-mono bg-[#090D14] border border-slate-800 rounded-lg text-emerald-300"
                          >
                            {project.ndkConfig.jniExports.map((fn) => (
                              <option key={fn} value={fn}>
                                C++ JNI: {fn}()
                              </option>
                            ))}
                          </select>
                        )}

                        {action.type === 'increment_metric' && (
                          <div className="grid grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={action.metricKey || 'puntaje'}
                              onChange={(e) =>
                                updateAction(action.id, { metricKey: e.target.value })
                              }
                              placeholder="Métrica (ej. puntaje)"
                              className="w-full px-3 py-2 text-xs bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                            />
                            <input
                              type="number"
                              value={action.delta ?? 100}
                              onChange={(e) =>
                                updateAction(action.id, { delta: Number(e.target.value) })
                              }
                              className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#090D14] border border-slate-800 rounded-lg text-slate-100"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add Action Grid */}
                <div className="mt-5 pt-5 border-t border-slate-800/80">
                  <div className="text-xs font-medium text-slate-400 mb-3">
                    Añadir bloque de acción sin escribir código
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ACTION_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.type}
                          type="button"
                          onClick={() => handleAddAction(opt.type)}
                          className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0E1524] hover:bg-[#172236] border border-slate-800 hover:border-emerald-500/40 text-left transition-colors"
                        >
                          <Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {opt.label}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {opt.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

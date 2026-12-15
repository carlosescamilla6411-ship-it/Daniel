import React, { useState } from 'react';
import { Code2, Database, Plus, Search, Table2, Trash2 } from 'lucide-react';
import {
  AppProject,
  ColumnType,
  DatabaseColumn,
  DatabaseRow,
  DatabaseTable,
} from '../types/studio';
import { generateDatabaseSql } from '../utils/codeGenerators';

interface DatabaseStudioProps {
  project: AppProject;
  onUpdateProject: (updater: (prev: AppProject) => AppProject) => void;
}

export const DatabaseStudio: React.FC<DatabaseStudioProps> = ({
  project,
  onUpdateProject,
}) => {
  const [activeTableId, setActiveTableId] = useState<string>(
    project.databaseTables[0]?.id || ''
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [showSql, setShowSql] = useState(false);

  const [newTableName, setNewTableName] = useState('');
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<ColumnType>('texto');
  const [draftRow, setDraftRow] = useState<Record<string, string>>({});

  const activeTable: DatabaseTable | null =
    project.databaseTables.find((t) => t.id === activeTableId) ||
    project.databaseTables[0] ||
    null;

  const updateTable = (
    tableId: string,
    updater: (table: DatabaseTable) => DatabaseTable
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      databaseTables: prev.databaseTables.map((t) =>
        t.id === tableId ? updater(t) : t
      ),
    }));
  };

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTableName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_');
    if (!cleaned) return;
    const id = `tbl_${Date.now()}`;
    const created: DatabaseTable = {
      id,
      name: cleaned,
      description: 'Tabla creada visualmente sin SQL manual',
      columns: [
        { id: `c_${Date.now()}_1`, name: 'titulo', type: 'texto', required: true },
        { id: `c_${Date.now()}_2`, name: 'valor', type: 'numero' },
        { id: `c_${Date.now()}_3`, name: 'activo', type: 'booleano' },
      ],
      rows: [],
    };
    onUpdateProject((prev) => ({
      ...prev,
      databaseTables: [...prev.databaseTables, created],
    }));
    setActiveTableId(id);
    setNewTableName('');
  };

  const handleDeleteTable = (tableId: string) => {
    if (project.databaseTables.length <= 1) return;
    onUpdateProject((prev) => {
      const next = prev.databaseTables.filter((t) => t.id !== tableId);
      return { ...prev, databaseTables: next };
    });
    if (activeTableId === tableId) {
      setActiveTableId(project.databaseTables[0]?.id || '');
    }
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable) return;
    const cleaned = newColName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_');
    if (!cleaned) return;
    if (activeTable.columns.some((c) => c.name === cleaned)) return;

    const col: DatabaseColumn = {
      id: `col_${Date.now()}`,
      name: cleaned,
      type: newColType,
    };

    updateTable(activeTable.id, (t) => ({
      ...t,
      columns: [...t.columns, col],
      rows: t.rows.map((r) => ({
        ...r,
        values: {
          ...r.values,
          [col.name]:
            col.type === 'numero' ? 0 : col.type === 'booleano' ? false : '',
        },
      })),
    }));
    setNewColName('');
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable) return;

    const values: Record<string, string | number | boolean> = {};
    activeTable.columns.forEach((col) => {
      const raw = draftRow[col.name];
      if (col.type === 'numero') {
        values[col.name] = Number(raw || 0);
      } else if (col.type === 'booleano') {
        values[col.name] = raw === 'true' || raw === 'sí' || raw === '1';
      } else {
        values[col.name] = raw?.trim() || `Dato ${activeTable.rows.length + 1}`;
      }
    });

    const newRow: DatabaseRow = {
      id: `row_${Date.now()}`,
      values,
    };

    updateTable(activeTable.id, (t) => ({
      ...t,
      rows: [newRow, ...t.rows],
    }));
    setDraftRow({});
  };

  const handleDeleteRow = (rowId: string) => {
    if (!activeTable) return;
    updateTable(activeTable.id, (t) => ({
      ...t,
      rows: t.rows.filter((r) => r.id !== rowId),
    }));
  };

  const filteredRows = activeTable
    ? activeTable.rows.filter((row) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return Object.values(row.values).some((v) =>
          String(v).toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/80 bg-[#0E1420]">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Base de Datos Visual Integrada
          </h2>
          <p className="text-xs text-slate-400">
            Crea tablas, columnas y registros en vivo conectados a tu app Android (Room SQL, SQLite, C# y Dart).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSql((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#161F30] hover:bg-[#1E2A40] border border-slate-700 text-slate-100 rounded-lg transition-colors whitespace-nowrap"
        >
          <Code2 className="w-3.5 h-3.5 text-emerald-400" />
          {showSql ? 'Volver al editor visual' : 'Ver SQL generado'}
        </button>
      </div>

      {showSql ? (
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="text-xs text-slate-400 mb-3">
            Esquema SQL / Room generado automáticamente desde tus tablas visuales
          </div>
          <pre className="p-5 rounded-xl bg-[#0C121D] border border-slate-800 text-xs font-mono text-emerald-200 overflow-x-auto leading-relaxed">
            {generateDatabaseSql(project)}
          </pre>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* Left: Collections / Tables */}
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800/80 p-5 overflow-y-auto">
            <div className="text-xs font-medium text-slate-400 mb-3">
              Tablas de la app ({project.databaseTables.length})
            </div>

            <form onSubmit={handleCreateTable} className="flex items-center gap-2 mb-4">
              <input
                type="text"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="Nueva tabla (ej. partidas)"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shrink-0"
                title="Crear tabla"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-2">
              {project.databaseTables.map((table) => {
                const active = activeTable?.id === table.id;
                return (
                  <div
                    key={table.id}
                    onClick={() => setActiveTableId(table.id)}
                    className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#152235] border-emerald-500/50'
                        : 'bg-[#111827] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Table2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-100 truncate font-mono">
                          {table.name}
                        </span>
                      </div>
                      {project.databaseTables.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTable(table.id);
                          }}
                          className="p-1 text-slate-500 hover:text-rose-400"
                          title="Eliminar tabla"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      {table.columns.length} columnas · {table.rows.length} registros
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right: Columns + Live Data Table */}
          <section className="lg:col-span-8 p-6 overflow-y-auto space-y-6">
            {!activeTable ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Crea o selecciona una tabla para empezar.
              </div>
            ) : (
              <>
                {/* Schema Editor */}
                <div className="pb-5 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-100 font-mono">
                        {activeTable.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {activeTable.description}
                      </p>
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {activeTable.rows.length} filas en vivo
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddColumn}
                    className="flex flex-wrap items-center gap-2 mt-4"
                  >
                    <input
                      type="text"
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      placeholder="Añadir columna (ej. puntaje)"
                      className="flex-1 min-w-[160px] px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                    />
                    <select
                      value={newColType}
                      onChange={(e) => setNewColType(e.target.value as ColumnType)}
                      className="px-3 py-2 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100"
                    >
                      <option value="texto">Texto</option>
                      <option value="numero">Número</option>
                      <option value="booleano">Sí / No</option>
                      <option value="fecha">Fecha</option>
                      <option value="imagen">Imagen URL</option>
                    </select>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#172236] hover:bg-[#1F2E47] border border-slate-700 text-slate-100 rounded-lg whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Añadir columna
                    </button>
                  </form>
                </div>

                {/* Insert New Row Form */}
                <form
                  onSubmit={handleAddRow}
                  className="p-4 rounded-xl bg-[#111827] border border-slate-800 space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-200">
                    Insertar nuevo registro en «{activeTable.name}»
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {activeTable.columns.map((col) => (
                      <div key={col.id}>
                        <label className="block text-[11px] text-slate-400 mb-1 font-mono">
                          {col.name} ({col.type})
                        </label>
                        {col.type === 'booleano' ? (
                          <select
                            value={draftRow[col.name] || 'true'}
                            onChange={(e) =>
                              setDraftRow((prev) => ({
                                ...prev,
                                [col.name]: e.target.value,
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-[#090D14] border border-slate-800 rounded-md text-slate-100"
                          >
                            <option value="true">Sí (true)</option>
                            <option value="false">No (false)</option>
                          </select>
                        ) : (
                          <input
                            type={col.type === 'numero' ? 'number' : 'text'}
                            value={draftRow[col.name] || ''}
                            onChange={(e) =>
                              setDraftRow((prev) => ({
                                ...prev,
                                [col.name]: e.target.value,
                              }))
                            }
                            placeholder={`Valor de ${col.name}`}
                            className="w-full px-2.5 py-1.5 text-xs bg-[#090D14] border border-slate-800 rounded-md text-slate-100"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                    >
                      <Database className="w-3.5 h-3.5" />
                      Guardar registro
                    </button>
                  </div>
                </form>

                {/* Live Records Grid */}
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="text-xs font-semibold text-slate-300">
                      Registros almacenados
                    </div>
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Filtrar registros..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#111827] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {filteredRows.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-800 rounded-xl text-xs text-slate-400">
                      No hay registros que coincidan. Agrega una fila arriba para verla al instante en tu app.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-800 rounded-xl bg-[#111827]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400 bg-[#0D1320]">
                            {activeTable.columns.map((col) => (
                              <th
                                key={col.id}
                                className={`px-4 py-2.5 font-medium ${
                                  col.type === 'numero' ? 'text-right' : 'text-left'
                                }`}
                              >
                                {col.name}
                              </th>
                            ))}
                            <th className="px-3 py-2.5 w-10 text-right"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 text-xs">
                          {filteredRows.map((row) => (
                            <tr
                              key={row.id}
                              className="hover:bg-[#172133] transition-colors"
                            >
                              {activeTable.columns.map((col) => {
                                const val = row.values[col.name];
                                return (
                                  <td
                                    key={col.id}
                                    className={`px-4 py-2.5 ${
                                      col.type === 'numero'
                                        ? 'text-right font-mono tabular-nums text-emerald-300'
                                        : 'text-slate-200'
                                    }`}
                                  >
                                    {col.type === 'booleano'
                                      ? val
                                        ? 'Sí'
                                        : 'No'
                                      : col.type === 'numero'
                                        ? Number(val ?? 0).toLocaleString()
                                        : String(val ?? '')}
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRow(row.id)}
                                  className="p-1 text-slate-500 hover:text-rose-400"
                                  title="Eliminar fila"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

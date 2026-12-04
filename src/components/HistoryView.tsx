import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Copy,
  ExternalLink,
  FileDown,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { SavedCIHistoryItem } from '../types/ci';

interface HistoryViewProps {
  history: SavedCIHistoryItem[];
  syncingIds?: Record<string, boolean>;
  onLoadItem: (item: SavedCIHistoryItem, asNewIncrement?: boolean) => void;
  onDownloadItem: (item: SavedCIHistoryItem) => void;
  onSyncItemToDrive?: (item: SavedCIHistoryItem) => void;
  onUpdateEciga: (id: string, value: string) => void;
  onDeleteItem: (id: string) => void;
  onStartNew: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  syncingIds = {},
  onLoadItem,
  onDownloadItem,
  onSyncItemToDrive,
  onUpdateEciga,
  onDeleteItem,
  onStartNew,
}) => {
  const [search, setSearch] = useState('');

  const filtered = history.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.data.numeroCI.toLowerCase().includes(q) ||
      (item.data.idEciga || '').toLowerCase().includes(q) ||
      item.data.proprioPublico.toLowerCase().includes(q) ||
      item.data.localExato.toLowerCase().includes(q) ||
      item.data.descricaoDetalhada.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Histórico de C.I.s emitidas ({history.length})</h2>
            <p className="text-xs text-slate-500">
              Reabra qualquer solicitação, consulte o arquivo no Google Drive ou baixe o PDF novamente.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nº da C.I., UBS ou serviço..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {history.length === 0
                ? 'Nenhuma C.I. foi salva em PDF ainda.'
                : 'Nenhum registro encontrado para essa pesquisa.'}
            </p>
            {history.length === 0 && (
              <button
                type="button"
                onClick={onStartNew}
                className="px-4 py-2 text-sm font-medium text-white bg-[#146C2E] rounded-md hover:bg-[#0f5423] transition-colors"
              >
                Preencher primeira C.I.
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">C.I. Nº</th>
                  <th className="py-2.5 px-4">ID ECIGA</th>
                  <th className="py-2.5 px-4">Próprio Público</th>
                  <th className="py-2.5 px-4">Local / Resumo</th>
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-4">Google Drive</th>
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const isSyncing = Boolean(syncingIds[item.id]);
                  const isSynced = item.driveStatus === 'synced' && Boolean(item.driveWebViewLink);
                  const hasError = item.driveStatus === 'error';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {item.data.numeroCI}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          aria-label={`ID ECIGA da C.I. ${item.data.numeroCI}`}
                          placeholder="Informar ID ECIGA"
                          value={item.data.idEciga || ''}
                          onChange={(event) => onUpdateEciga(item.id, event.target.value)}
                          className="w-36 rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-[#146C2E] focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">{item.data.proprioPublico || '-'}</td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {item.data.localExato ? `${item.data.localExato} · ` : ''}
                        {item.data.descricaoDetalhada}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap font-mono-tabular">
                        {new Date(item.savedAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isSyncing ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#146C2E]" />
                            Enviando...
                          </span>
                        ) : isSynced ? (
                          <a
                            href={item.driveWebViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={
                              item.driveSyncedAt
                                ? `Salvo no Google Drive em ${new Date(item.driveSyncedAt).toLocaleString('pt-BR')}`
                                : 'Abrir PDF no Google Drive'
                            }
                            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Abrir no Drive
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {hasError ? (
                              <span
                                title={item.driveError || 'Erro ao enviar ao Drive'}
                                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"
                              >
                                <CloudOff className="w-3.5 h-3.5" />
                                Erro
                              </span>
                            ) : null}
                            {onSyncItemToDrive ? (
                              <button
                                type="button"
                                onClick={() => onSyncItemToDrive(item)}
                                title={item.driveError || 'Enviar PDF desta C.I. para o Google Drive'}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-[#146C2E] hover:text-[#146C2E] transition-colors"
                              >
                                <CloudUpload className="w-3.5 h-3.5" />
                                {hasError ? 'Reenviar' : 'Enviar ao Drive'}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Pendente</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLoadItem(item, false)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onLoadItem(item, true)}
                            title="Duplicar com próximo número de C.I."
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#146C2E] bg-[#146C2E]/10 rounded hover:bg-[#146C2E]/20 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            Duplicar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadItem(item)}
                            title="Baixar PDF novamente"
                            className="p-1.5 text-slate-600 hover:text-[#146C2E] transition-colors"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            title="Excluir do histórico"
                            className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

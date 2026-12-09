import React, { useState } from 'react';
import { Check, Copy, FileDown, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { SavedCIHistoryItem } from '../types/ci';

interface HistoryViewProps {
  history: SavedCIHistoryItem[];
  isLoading?: boolean;
  historyError?: string | null;
  ecigaStatus?: Record<string, 'saving' | 'saved' | 'error'>;
  onRefresh?: () => void;
  onClearAll?: () => void;
  onLoadItem: (item: SavedCIHistoryItem, asNewIncrement?: boolean) => void;
  onDownloadItem: (item: SavedCIHistoryItem) => void;
  onUpdateEciga: (id: string, value: string, immediate?: boolean) => void;
  onDeleteItem: (id: string) => void;
  onStartNew: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  isLoading = false,
  historyError = null,
  ecigaStatus = {},
  onRefresh,
  onClearAll,
  onLoadItem,
  onDownloadItem,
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
    <div className="max-w-5xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Histórico compartilhado de C.I.s emitidas ({history.length})</h2>
            <p className="text-xs text-slate-500">
              Todas as C.I.s salvas pela equipe autorizada ficam disponíveis aqui em qualquer dispositivo ou navegador.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                Atualizar
              </button>
            ) : null}
            {onClearAll && history.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Deseja apagar todas as C.I.s do histórico compartilhado para começar do zero?')) {
                    onClearAll();
                  }
                }}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar tudo
              </button>
            ) : null}
            <div className="relative flex-1 sm:w-72">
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
        </div>

        {historyError ? (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            {historyError}
          </div>
        ) : null}

        {isLoading && history.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Carregando histórico compartilhado de C.I.s...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {history.length === 0
                ? 'Nenhuma C.I. foi salva no histórico compartilhado ainda.'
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
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {item.data.numeroCI}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`ID ECIGA da C.I. ${item.data.numeroCI}`}
                          placeholder="Informar ID ECIGA"
                          value={item.data.idEciga || ''}
                          onChange={(event) => onUpdateEciga(item.id, event.target.value, false)}
                          onBlur={(event) => onUpdateEciga(item.id, event.target.value, true)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              onUpdateEciga(item.id, event.currentTarget.value, true);
                            }
                          }}
                          className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-[#146C2E] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdateEciga(item.id, item.data.idEciga || '', true)}
                          title="Salvar ID ECIGA"
                          className="inline-flex items-center gap-1 rounded-md border border-[#146C2E]/30 bg-[#146C2E]/10 px-2 py-1.5 text-[11px] font-semibold text-[#146C2E] hover:bg-[#146C2E]/20 cursor-pointer shrink-0"
                        >
                          {ecigaStatus[item.id] === 'saved' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {ecigaStatus[item.id] === 'saving'
                              ? '...'
                              : ecigaStatus[item.id] === 'saved'
                              ? 'Salvo'
                              : 'Salvar'}
                          </span>
                        </button>
                      </div>
                      {ecigaStatus[item.id] === 'error' ? (
                        <div className="text-[10px] text-red-600 mt-1 font-medium">
                          Erro ao salvar
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-slate-800 font-medium">{item.data.proprioPublico || '-'}</td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                      {item.data.localExato ? `${item.data.localExato} · ` : ''}
                      {item.data.descricaoDetalhada}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap font-mono-tabular">
                      {new Date(item.savedAt).toLocaleDateString('pt-BR')}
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

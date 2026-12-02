import React, { useState } from 'react';
import { Plus, Trash2, ArrowUpRight, Search } from 'lucide-react';
import { PublicUnit } from '../types/ci';

interface UnitsManagerProps {
  units: PublicUnit[];
  onAddUnit: (unit: Omit<PublicUnit, 'id'>) => void;
  onDeleteUnit: (id: string) => void;
  onUseUnit: (unit: PublicUnit) => void;
}

export const UnitsManager: React.FC<UnitsManagerProps> = ({
  units,
  onAddUnit,
  onDeleteUnit,
  onUseUnit,
}) => {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [defaultResponsible, setDefaultResponsible] = useState('');

  const filtered = units.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.address.toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) return;
    onAddUnit({
      name: name.trim(),
      address: address.trim(),
      defaultResponsible: defaultResponsible.trim() || 'Coordenação da Unidade',
    });
    setName('');
    setAddress('');
    setDefaultResponsible('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-1">Cadastrar nova Unidade / Próprio Público</h2>
        <p className="text-xs text-slate-600 mb-4">
          As unidades salvas aparecem no preenchimento automático de endereço e responsável.
        </p>

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome da Unidade</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: UBS Cristal"
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Endereço Completo</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ex: Rua Ônix, 250 - Conjunto Cristal"
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Responsável</label>
            <input
              type="text"
              value={defaultResponsible}
              onChange={(e) => setDefaultResponsible(e.target.value)}
              placeholder="Ex: Cristiane"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#146C2E] rounded-md hover:bg-[#0f5423] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Unidades cadastradas ({units.length})</h3>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar unidade ou rua..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Próprio Público</th>
                <th className="py-2.5 px-4">Endereço Completo</th>
                <th className="py-2.5 px-4">Responsável Padrão</th>
                <th className="py-2.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                    Nenhuma unidade encontrada para a busca informada.
                  </td>
                </tr>
              ) : (
                filtered.map((unit) => (
                  <tr key={unit.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{unit.name}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {unit.address || <span className="text-slate-400 italic">Não informado</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {unit.defaultResponsible || <span className="text-slate-400 italic">-</span>}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUseUnit(unit)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#146C2E] bg-[#146C2E]/10 rounded hover:bg-[#146C2E]/20 transition-colors whitespace-nowrap shrink-0"
                        >
                          Usar na C.I.
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteUnit(unit.id)}
                          title="Remover unidade"
                          className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

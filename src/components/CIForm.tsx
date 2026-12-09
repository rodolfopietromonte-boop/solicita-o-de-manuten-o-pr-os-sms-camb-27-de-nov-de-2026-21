import React, { useEffect, useState } from 'react';
import {
  Plus,
  RotateCcw,
  Sparkles,
  FileDown,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Trash2,
  BookmarkPlus,
  Check,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { CIDocumentData, FichaLevantamento, MaintenanceCategory, PublicUnit, ServicePreset } from '../types/ci';
import {
  COMMON_LOCATIONS,
  MAINTENANCE_TYPE_LABELS,
  SERVICE_PRESETS,
  buildAutoDescriptionFromState,
  formatCambéDate,
  incrementCINumber,
} from '../data/cambeUnits';

interface CISigner {
  id: string;
  name: string;
  role: string;
  isDefault?: boolean;
}

const SIGNERS_STORAGE_KEY = 'cambe_saude_ci_signers_v1';

const DEFAULT_SIGNERS: CISigner[] = [
  {
    id: 'signer-dhouglas',
    name: 'Dhouglas Henrique Leiria Souza',
    role: 'Chefe de divisão de Almoxarifado e Manutenção',
    isDefault: true,
  },
];

function loadSavedSigners(): CISigner[] {
  try {
    const raw = localStorage.getItem(SIGNERS_STORAGE_KEY);
    if (!raw) return DEFAULT_SIGNERS;
    const parsed = JSON.parse(raw) as CISigner[];
    if (!Array.isArray(parsed)) return DEFAULT_SIGNERS;
    const custom = parsed.filter(
      (s) =>
        s &&
        typeof s.name === 'string' &&
        typeof s.role === 'string' &&
        s.id !== 'signer-dhouglas'
    );
    return [...DEFAULT_SIGNERS, ...custom];
  } catch {
    return DEFAULT_SIGNERS;
  }
}

interface CIFormProps {
  data: CIDocumentData;
  units: PublicUnit[];
  onChange: (next: CIDocumentData) => void;
  onSaveUnit: (unit: Omit<PublicUnit, 'id'>) => void;
  onNewBlank: () => void;
  onLoadModelExample: () => void;
  onDownloadPDF: () => void;
  isGeneratingPDF: boolean;
}

export const CIForm: React.FC<CIFormProps> = ({
  data,
  units,
  onChange,
  onSaveUnit,
  onNewBlank,
  onLoadModelExample,
  onDownloadPDF,
  isGeneratingPDF,
}) => {
  const [showHeaderAdvanced, setShowHeaderAdvanced] = useState(false);
  const [unitSavedFeedback, setUnitSavedFeedback] = useState(false);

  const [signers, setSigners] = useState<CISigner[]>(() => loadSavedSigners());
  const [showNewSignerForm, setShowNewSignerForm] = useState(false);
  const [newSignerName, setNewSignerName] = useState('');
  const [newSignerRole, setNewSignerRole] = useState('');
  const [signerError, setSignerError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SIGNERS_STORAGE_KEY, JSON.stringify(signers));
    } catch {
      // Ignore storage errors
    }
  }, [signers]);

  const activeSigner = signers.find(
    (s) =>
      s.name.trim().toLowerCase() === data.assinanteNome.trim().toLowerCase() &&
      s.role.trim().toLowerCase() === data.assinanteCargo.trim().toLowerCase()
  );

  const handleSelectSigner = (signerId: string) => {
    const found = signers.find((s) => s.id === signerId);
    if (!found) return;
    onChange({
      ...data,
      assinanteNome: found.name,
      assinanteCargo: found.role,
    });
  };

  const handleAddSigner = () => {
    const name = newSignerName.trim();
    const role = newSignerRole.trim();
    if (!name || !role) {
      setSignerError('Preencha o nome completo e o cargo do assinante.');
      return;
    }
    const created: CISigner = {
      id: `signer-${Date.now()}`,
      name,
      role,
    };
    setSigners((prev) => [...prev, created]);
    onChange({
      ...data,
      assinanteNome: created.name,
      assinanteCargo: created.role,
    });
    setNewSignerName('');
    setNewSignerRole('');
    setSignerError(null);
    setShowNewSignerForm(false);
  };

  const handleRemoveSigner = (signerId: string) => {
    const target = signers.find((s) => s.id === signerId);
    if (!target || target.isDefault) return;
    const next = signers.filter((s) => s.id !== signerId);
    setSigners(next);
    if (activeSigner?.id === signerId) {
      onChange({
        ...data,
        assinanteNome: DEFAULT_SIGNERS[0].name,
        assinanteCargo: DEFAULT_SIGNERS[0].role,
      });
    }
  };

  const updateWithAutoText = (draft: CIDocumentData) => {
    if (draft.autoDescricao) {
      return {
        ...draft,
        descricaoDetalhada: buildAutoDescriptionFromState(draft),
      };
    }
    return draft;
  };

  const handleField = <K extends keyof CIDocumentData>(key: K, value: CIDocumentData[K]) => {
    const next = { ...data, [key]: value };
    onChange(key === 'localExato' ? updateWithAutoText(next) : next);
  };

  const handleSelectUnit = (unitId: string) => {
    if (!unitId) return;
    const found = units.find((u) => u.id === unitId);
    if (!found) return;
    onChange({
      ...data,
      proprioPublico: found.name,
      enderecoCompleto: found.address,
      responsavel: found.defaultResponsible,
    });
  };

  const handleToggleTipo = (cat: MaintenanceCategory) => {
    const nextTipos = {
      ...data.tiposManutencao,
      [cat]: !data.tiposManutencao[cat],
    };
    onChange(updateWithAutoText({ ...data, tiposManutencao: nextTipos }));
  };

  const handleApplyPreset = (preset: ServicePreset) => {
    const nextTipos: Record<MaintenanceCategory, boolean> = {
      eletrica: Boolean(preset.tipos.eletrica),
      hidrossanitaria: Boolean(preset.tipos.hidrossanitaria),
      calhaCobertura: Boolean(preset.tipos.calhaCobertura),
      esquadrias: Boolean(preset.tipos.esquadrias),
      civil: Boolean(preset.tipos.civil),
      outro: Boolean(preset.tipos.outro),
    };
    const nextLocal = data.localExato.trim() ? data.localExato : preset.defaultLocal || '';
    const nextFicha: FichaLevantamento = preset.fichaPatch
      ? {
          ...data.ficha,
          ...preset.fichaPatch,
        }
      : data.ficha;

    onChange({
      ...data,
      localExato: nextLocal,
      tiposManutencao: nextTipos,
      ficha: nextFicha,
      autoDescricao: preset.id !== 'acabamento-ar',
      descricaoDetalhada: preset.buildDescription(nextLocal),
    });
  };

  const updateFicha = (updater: (prev: FichaLevantamento) => FichaLevantamento, autoCategory?: MaintenanceCategory) => {
    const nextFicha = updater(data.ficha);
    const nextTipos = autoCategory
      ? { ...data.tiposManutencao, [autoCategory]: true }
      : data.tiposManutencao;
    onChange(updateWithAutoText({ ...data, ficha: nextFicha, tiposManutencao: nextTipos }));
  };

  const handleAddImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const selected = Array.from(files).slice(0, 4 - data.anexosImagens.length);
    const loaded = await Promise.all(
      selected.map(
        (file) =>
          new Promise<{ id: string; name: string; dataUrl: string } | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                resolve({
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  name: file.name,
                  dataUrl: reader.result,
                });
              } else {
                resolve(null);
              }
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          }),
      ),
    );

    const valid = loaded.filter((item): item is { id: string; name: string; dataUrl: string } => item !== null);
    if (valid.length > 0) {
      onChange({
        ...data,
        anexosImagens: [...data.anexosImagens, ...valid],
      });
    }
    e.target.value = '';
  };

  const handleSaveCurrentUnit = () => {
    if (!data.proprioPublico.trim() || !data.enderecoCompleto.trim()) return;
    onSaveUnit({
      name: data.proprioPublico.trim(),
      address: data.enderecoCompleto.trim(),
      defaultResponsible: data.responsavel.trim() || 'Coordenação da Unidade',
    });
    setUnitSavedFeedback(true);
    setTimeout(() => setUnitSavedFeedback(false), 2000);
  };

  const selectedUnitId =
    units.find((u) => u.name.toLowerCase() === data.proprioPublico.trim().toLowerCase())?.id || '';

  return (
    <div className="space-y-5">
      {/* Barra de ações rápidas do formulário */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
        <div className="text-xs text-slate-600">
          Preencha os campos abaixo ou escolha uma unidade e um modelo rápido.
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLoadModelExample}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Carregar exemplo do modelo
          </button>
          <button
            type="button"
            onClick={onNewBlank}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nova C.I. em branco
          </button>
        </div>
      </div>

      {/* 1. Número da C.I. e Data */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">01. Identificação da Comunicação Interna</h2>
          <button
            type="button"
            onClick={() => setShowHeaderAdvanced((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            {showHeaderAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showHeaderAdvanced ? 'Ocultar DE / PARA / Assinatura' : 'Editar DE / PARA / Assinatura'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="numero-ci" className="block text-xs font-medium text-slate-700 mb-1.5">
              Número da C.I. (editável)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="numero-ci"
                type="text"
                value={data.numeroCI}
                onChange={(e) => handleField('numeroCI', e.target.value)}
                placeholder="Ex: 589/2026"
                className="font-mono-tabular w-full px-3 py-2 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#146C2E]/25 focus:border-[#146C2E]"
              />
              <button
                type="button"
                onClick={() => handleField('numeroCI', incrementCINumber(data.numeroCI))}
                title="Avançar para o próximo número sequencial"
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />1
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="data-extenso" className="block text-xs font-medium text-slate-700 mb-1.5">
              Data do documento
            </label>
            <div className="flex items-center gap-2">
              <input
                id="data-extenso"
                type="text"
                value={data.dataExtenso}
                onChange={(e) => handleField('dataExtenso', e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#146C2E]/25 focus:border-[#146C2E]"
              />
              <button
                type="button"
                onClick={() => handleField('dataExtenso', formatCambéDate(new Date()))}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Hoje
              </button>
            </div>
          </div>
        </div>

        {/* Assinante da C.I. (sempre visível) */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="select-ci-assinante"
              className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#146C2E]" />
              <span>Assinante da C.I.</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setShowNewSignerForm((prev) => !prev);
                setSignerError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C2E] hover:underline cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{showNewSignerForm ? 'Fechar cadastro' : '+ Cadastrar novo assinante'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0 w-full">
            <select
              id="select-ci-assinante"
              value={activeSigner?.id || ''}
              onChange={(e) => handleSelectSigner(e.target.value)}
              className="flex-1 min-w-0 w-full max-w-full truncate px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#146C2E]/25 focus:border-[#146C2E]"
            >
              {!activeSigner ? (
                <option value="">
                  {data.assinanteNome
                    ? `${data.assinanteNome} — ${data.assinanteCargo}`
                    : '-- Selecione um assinante --'}
                </option>
              ) : null}
              {signers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.role}
                </option>
              ))}
            </select>

            {activeSigner && !activeSigner.isDefault ? (
              <button
                type="button"
                onClick={() => handleRemoveSigner(activeSigner.id)}
                title="Remover este assinante cadastrado"
                className="p-2 text-red-600 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : null}
          </div>

          <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 break-words">
            <strong>Assinatura na C.I.:</strong> {data.assinanteNome || 'Não definido'} ·{' '}
            <span className="text-slate-500">{data.assinanteCargo || 'Cargo não definido'}</span>
          </div>

          {showNewSignerForm ? (
            <div className="p-3 rounded-md bg-emerald-50/60 border border-emerald-200 space-y-2.5">
              <div className="text-xs font-bold text-[#146C2E]">Cadastrar Novo Assinante</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    value={newSignerName}
                    onChange={(e) => {
                      setNewSignerName(e.target.value);
                      setSignerError(null);
                    }}
                    placeholder="Ex.: Maria Silva Santos"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Cargo / Função *
                  </label>
                  <input
                    type="text"
                    value={newSignerRole}
                    onChange={(e) => {
                      setNewSignerRole(e.target.value);
                      setSignerError(null);
                    }}
                    placeholder="Ex.: Diretora de Departamento"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
                  />
                </div>
              </div>
              {signerError ? (
                <div className="text-[11px] font-medium text-red-700">{signerError}</div>
              ) : null}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddSigner}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#146C2E] rounded-md hover:bg-[#0f5423] cursor-pointer"
                >
                  Salvar Assinante
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewSignerForm(false);
                    setSignerError(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {showHeaderAdvanced && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">DE:</label>
              <input
                type="text"
                value={data.de}
                onChange={(e) => handleField('de', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">PARA:</label>
              <input
                type="text"
                value={data.para}
                onChange={(e) => handleField('para', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">A/C:</label>
              <input
                type="text"
                value={data.ac}
                onChange={(e) => handleField('ac', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Assinante (Nome)</label>
              <input
                type="text"
                value={data.assinanteNome}
                onChange={(e) => handleField('assinanteNome', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Assinante (Cargo)</label>
              <input
                type="text"
                value={data.assinanteCargo}
                onChange={(e) => handleField('assinanteCargo', e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-[#146C2E]"
              />
            </div>
          </div>
        )}
      </section>

      {/* 2. Unidade / Próprio Público */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">02. Unidade / Próprio Público</h2>
          <span className="text-xs text-slate-500">Preenche endereço e responsável automaticamente</span>
        </div>

        <div>
          <label htmlFor="select-unidade" className="block text-xs font-medium text-slate-700 mb-1.5">
            Selecionar unidade cadastrada
          </label>
          <select
            id="select-unidade"
            value={selectedUnitId}
            onChange={(e) => handleSelectUnit(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#146C2E]/25 focus:border-[#146C2E]"
          >
            <option value="">-- Selecione uma unidade para autopreencher --</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.address ? `${unit.name} — ${unit.address}` : unit.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="proprio-publico" className="block text-xs font-medium text-slate-700 mb-1">
              Próprio Público
            </label>
            <input
              id="proprio-publico"
              type="text"
              value={data.proprioPublico}
              onChange={(e) => handleField('proprioPublico', e.target.value)}
              placeholder="Ex: Ubs Cristal"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>

          <div>
            <label htmlFor="responsavel-demanda" className="block text-xs font-medium text-slate-700 mb-1">
              Responsável pelo local/demanda
            </label>
            <input
              id="responsavel-demanda"
              type="text"
              value={data.responsavel}
              onChange={(e) => handleField('responsavel', e.target.value)}
              placeholder="Ex: Cristiane"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="endereco-completo" className="block text-xs font-medium text-slate-700 mb-1">
              Endereço Completo
            </label>
            <input
              id="endereco-completo"
              type="text"
              value={data.enderecoCompleto}
              onChange={(e) => handleField('enderecoCompleto', e.target.value)}
              placeholder="Ex: Rua Ônix, 250 - Conjunto Habitacional Cristal"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>
        </div>

        {data.proprioPublico.trim() && data.enderecoCompleto.trim() && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveCurrentUnit}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#146C2E] hover:text-[#0f5423] transition-colors whitespace-nowrap shrink-0"
            >
              {unitSavedFeedback ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              {unitSavedFeedback ? 'Unidade salva no catálogo!' : 'Salvar/atualizar unidade para próximos usos'}
            </button>
          </div>
        )}
      </section>

      {/* 3. Descrição do Serviço e Modelos Rápidos */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">03. Descrição do Serviço</h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={data.autoDescricao}
              onChange={(e) => {
                const enabled = e.target.checked;
                onChange({
                  ...data,
                  autoDescricao: enabled,
                  descricaoDetalhada: enabled ? buildAutoDescriptionFromState(data) : data.descricaoDetalhada,
                });
              }}
              className="accent-[#146C2E] w-4 h-4 rounded"
            />
            Atualizar texto automaticamente pela Ficha
          </label>
        </div>

        {/* Modelos rápidos de preenchimento */}
        <div>
          <div className="text-xs font-medium text-slate-700 mb-2">Modelos rápidos de solicitação (1 clique):</div>
          <div className="flex flex-wrap gap-1.5">
            {SERVICE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                title={preset.summary}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:border-[#146C2E] hover:text-[#146C2E] hover:bg-[#146C2E]/5 transition-colors whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="local-exato" className="block text-xs font-medium text-slate-700 mb-1">
            Local exato da ocorrência
          </label>
          <input
            id="local-exato"
            type="text"
            value={data.localExato}
            onChange={(e) => handleField('localExato', e.target.value)}
            placeholder="Ex: Sala de puericultura"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E] mb-2"
          />
          <div className="flex flex-wrap gap-1">
            {COMMON_LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => handleField('localExato', loc)}
                className={`px-2 py-1 text-[11px] rounded border transition-colors whitespace-nowrap shrink-0 ${
                  data.localExato.toLowerCase() === loc.toLowerCase()
                    ? 'bg-[#146C2E] text-white border-[#146C2E]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-700 mb-2">Tipo da manutenção solicitada</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {MAINTENANCE_TYPE_LABELS.map((item) => {
              const checked = Boolean(data.tiposManutencao[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleToggleTipo(item.key)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap shrink-0 ${
                    checked
                      ? 'bg-[#146C2E]/10 border-[#146C2E] text-[#146C2E]'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-sm border flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      checked ? 'bg-[#146C2E] border-[#146C2E] text-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {checked ? 'X' : ''}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="descricao-detalhada" className="block text-xs font-medium text-slate-700">
              Descrição detalhada da manutenção
            </label>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...data,
                  autoDescricao: true,
                  descricaoDetalhada: buildAutoDescriptionFromState(data),
                })
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#146C2E] hover:underline whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gerar texto formal agora
            </button>
          </div>
          <textarea
            id="descricao-detalhada"
            rows={4}
            value={data.descricaoDetalhada}
            onChange={(e) =>
              onChange({
                ...data,
                autoDescricao: false,
                descricaoDetalhada: e.target.value,
              })
            }
            placeholder="O texto formal é montado automaticamente conforme você preenche o local, tipo e a ficha abaixo."
            className="w-full px-3 py-2 text-sm leading-relaxed border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
          />
        </div>
      </section>

      {/* 4. Ficha de Levantamento de Serviços (Página 2) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">04. Ficha de Levantamento de Serviços (Página 2)</h2>
          <span className="text-xs text-slate-500">Opcional conforme necessidade</span>
        </div>

        {/* Troca de Lâmpada */}
        <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Troca de Lâmpada</div>
          <div className="grid grid-cols-5 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Quant.</label>
              <input
                type="text"
                value={data.ficha.lampada.quant}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, lampada: { ...f.lampada, quant: e.target.value } }), 'eletrica')
                }
                placeholder="0"
                className="font-mono-tabular w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Rosca</label>
              <input
                type="text"
                value={data.ficha.lampada.rosca}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, lampada: { ...f.lampada, rosca: e.target.value } }), 'eletrica')
                }
                placeholder="Qtd / X"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Tubular</label>
              <input
                type="text"
                value={data.ficha.lampada.tubular}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, lampada: { ...f.lampada, tubular: e.target.value } }), 'eletrica')
                }
                placeholder="Qtd / X"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Plafon</label>
              <input
                type="text"
                value={data.ficha.lampada.plafon}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, lampada: { ...f.lampada, plafon: e.target.value } }), 'eletrica')
                }
                placeholder="Qtd / X"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Outro</label>
              <input
                type="text"
                value={data.ficha.lampada.outro}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, lampada: { ...f.lampada, outro: e.target.value } }), 'eletrica')
                }
                placeholder="Qtd / X"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
          </div>
        </div>

        {/* Instalação Tomada/Interruptor */}
        <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Instalação Tomada / Interruptor</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Quant.</label>
              <input
                type="text"
                value={data.ficha.tomada.quant}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, tomada: { ...f.tomada, quant: e.target.value } }), 'eletrica')
                }
                placeholder="0"
                className="font-mono-tabular w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <div className="text-[11px] text-slate-600 mb-1">Serviço</div>
              <div className="flex gap-1">
                {(['aumentar', 'substituir'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() =>
                      updateFicha(
                        (f) => ({
                          ...f,
                          tomada: { ...f.tomada, servico: f.tomada.servico === op ? '' : op },
                        }),
                        'eletrica',
                      )
                    }
                    className={`flex-1 px-2 py-1.5 text-xs rounded border capitalize transition-colors ${
                      data.ficha.tomada.servico === op
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {op}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-600 mb-1">Tipo</div>
              <div className="flex gap-1">
                {(['sobrepor', 'embutir'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() =>
                      updateFicha(
                        (f) => ({
                          ...f,
                          tomada: { ...f.tomada, tipo: f.tomada.tipo === tp ? '' : tp },
                        }),
                        'eletrica',
                      )
                    }
                    className={`flex-1 px-2 py-1.5 text-xs rounded border capitalize transition-colors ${
                      data.ficha.tomada.tipo === tp
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Disjuntor */}
        <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Disjuntor</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Quant.</label>
              <input
                type="text"
                value={data.ficha.disjuntor.quant}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, disjuntor: { ...f.disjuntor, quant: e.target.value } }), 'eletrica')
                }
                placeholder="0"
                className="font-mono-tabular w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <div className="text-[11px] text-slate-600 mb-1">Serviço</div>
              <div className="flex gap-1">
                {(['aumentar', 'substituir'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() =>
                      updateFicha(
                        (f) => ({
                          ...f,
                          disjuntor: { ...f.disjuntor, servico: f.disjuntor.servico === op ? '' : op },
                        }),
                        'eletrica',
                      )
                    }
                    className={`flex-1 px-2 py-1.5 text-xs rounded border capitalize transition-colors ${
                      data.ficha.disjuntor.servico === op
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {op}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-600 mb-1">Capacidade</div>
              <div className="flex gap-1">
                {(['10A', '16A', 'outro'] as const).map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() =>
                      updateFicha(
                        (f) => ({
                          ...f,
                          disjuntor: { ...f.disjuntor, capacidade: f.disjuntor.capacidade === cap ? '' : cap },
                        }),
                        'eletrica',
                      )
                    }
                    className={`flex-1 px-2 py-1.5 text-xs rounded border transition-colors ${
                      data.ficha.disjuntor.capacidade === cap
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {cap === 'outro' ? 'Outro' : cap}
                  </button>
                ))}
              </div>
              {data.ficha.disjuntor.capacidade === 'outro' && (
                <input
                  type="text"
                  value={data.ficha.disjuntor.capacidadeOutro || ''}
                  onChange={(e) =>
                    updateFicha(
                      (f) => ({ ...f, disjuntor: { ...f.disjuntor, capacidadeOutro: e.target.value } }),
                      'eletrica',
                    )
                  }
                  placeholder="Ex: 20A, 32A"
                  className="mt-1.5 w-full px-2 py-1 text-xs border border-slate-300 rounded"
                />
              )}
            </div>
          </div>
        </div>

        {/* Vaso Sanitário */}
        <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Vazamento / Conserto Vaso Sanitário</div>
          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Quant.</label>
              <input
                type="text"
                value={data.ficha.vaso.quant}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, vaso: { ...f.vaso, quant: e.target.value } }), 'hidrossanitaria')
                }
                placeholder="0"
                className="font-mono-tabular w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Válvula Descarga</label>
              <input
                type="text"
                value={data.ficha.vaso.valvulaDescarga}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, vaso: { ...f.vaso, valvulaDescarga: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Caixa Acoplada</label>
              <input
                type="text"
                value={data.ficha.vaso.caixaAcoplada}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, vaso: { ...f.vaso, caixaAcoplada: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Fixação do Vaso</label>
              <input
                type="text"
                value={data.ficha.vaso.fixacaoVaso}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, vaso: { ...f.vaso, fixacaoVaso: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
          </div>
        </div>

        {/* Conserto / Troca de Torneira */}
        <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">Conserto / Troca de Torneira</div>
          <div className="grid grid-cols-5 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Quant.</label>
              <input
                type="text"
                value={data.ficha.torneira.quant}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, torneira: { ...f.torneira, quant: e.target.value } }), 'hidrossanitaria')
                }
                placeholder="0"
                className="font-mono-tabular w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Pia Bancada</label>
              <input
                type="text"
                value={data.ficha.torneira.piaBancada}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, torneira: { ...f.torneira, piaBancada: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Pia Parede</label>
              <input
                type="text"
                value={data.ficha.torneira.piaParede}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, torneira: { ...f.torneira, piaParede: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Jardim</label>
              <input
                type="text"
                value={data.ficha.torneira.jardim}
                onChange={(e) =>
                  updateFicha((f) => ({ ...f, torneira: { ...f.torneira, jardim: e.target.value } }), 'hidrossanitaria')
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Lavatório</label>
              <input
                type="text"
                value={data.ficha.torneira.lavatorio}
                onChange={(e) =>
                  updateFicha(
                    (f) => ({ ...f, torneira: { ...f.torneira, lavatorio: e.target.value } }),
                    'hidrossanitaria',
                  )
                }
                placeholder="X / Qtd"
                className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded text-center"
              />
            </div>
          </div>
        </div>

        {/* Perguntas complementares e Anexos */}
        <div className="space-y-3 pt-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Outro tipo de serviço (descrever detalhadamente)
            </label>
            <input
              type="text"
              value={data.ficha.outroServicoDetalhe}
              onChange={(e) => updateFicha((f) => ({ ...f, outroServicoDetalhe: e.target.value }))}
              placeholder="Opcional"
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-medium text-slate-700 mb-1.5">Este serviço já foi solicitado antes?</div>
              <div className="flex items-center gap-2">
                {(['nao', 'sim'] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      updateFicha((f) => ({
                        ...f,
                        solicitadoAntes: f.solicitadoAntes === val ? '' : val,
                      }))
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      data.ficha.solicitadoAntes === val
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {val === 'nao' ? 'Não' : 'Sim'}
                  </button>
                ))}
                {data.ficha.solicitadoAntes === 'sim' && (
                  <input
                    type="text"
                    value={data.ficha.solicitadoAntesCI}
                    onChange={(e) => updateFicha((f) => ({ ...f, solicitadoAntesCI: e.target.value }))}
                    placeholder="CI nº"
                    className="font-mono-tabular flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-1.5">
                Já foi executado antes e voltou a dar problema?
              </div>
              <div className="flex items-center gap-2">
                {(['nao', 'sim'] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      updateFicha((f) => ({
                        ...f,
                        executadoAntesProblema: f.executadoAntesProblema === val ? '' : val,
                      }))
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      data.ficha.executadoAntesProblema === val
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {val === 'nao' ? 'Não' : 'Sim'}
                  </button>
                ))}
                {data.ficha.executadoAntesProblema === 'sim' && (
                  <input
                    type="text"
                    value={data.ficha.executadoAntesData}
                    onChange={(e) => updateFicha((f) => ({ ...f, executadoAntesData: e.target.value }))}
                    placeholder="Qual data?"
                    className="font-mono-tabular flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Anexos (texto / fotos opcionais)</label>
            <input
              type="text"
              value={data.ficha.anexosTexto}
              onChange={(e) => updateFicha((f) => ({ ...f, anexosTexto: e.target.value }))}
              placeholder="Ex: Fotos do local em anexo"
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#146C2E] mb-2"
            />
            <div className="flex flex-wrap items-center gap-2">
              {data.anexosImagens.length < 4 && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer transition-colors">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Anexar foto ({data.anexosImagens.length}/4)
                  <input type="file" accept="image/*" multiple onChange={handleAddImages} className="hidden" />
                </label>
              )}
              {data.anexosImagens.map((img) => (
                <div
                  key={img.id}
                  className="inline-flex items-center gap-2 px-2 py-1 text-xs bg-slate-100 border border-slate-200 rounded"
                >
                  <span className="max-w-[120px] truncate">{img.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...data,
                        anexosImagens: data.anexosImagens.filter((a) => a.id !== img.id),
                      })
                    }
                    className="text-slate-500 hover:text-red-600"
                    title="Remover anexo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Botão final de salvar em PDF ao término do formulário */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onDownloadPDF}
          disabled={isGeneratingPDF}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#146C2E] rounded-lg hover:bg-[#0f5423] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          {isGeneratingPDF ? 'Gerando PDF...' : 'Salvar em PDF'}
        </button>
      </div>
    </div>
  );
};

import { useState } from 'react';
import { Building2, HeartPulse, RotateCcw, Send, Sparkles } from 'lucide-react';
import {
  BUILDING_INTERVENTION_TYPES,
  BUILDING_SPECIALTIES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CONDITIONS,
  EQUIPMENT_SERVICE_TYPES,
  HEALTH_UNITS,
  MEDICAL_EQUIPMENTS_BY_CATEGORY,
  OPERATIONAL_IMPACTS,
  PRIORITY_MATRIX,
  QUICK_OCCURRENCE_PRESETS,
  SECTOR_LOCATIONS,
} from '../data/catalog';
import type {
  Discipline,
  MaintenanceFormState,
  MaintenanceOrder,
  PriorityLevel,
} from '../types/maintenance';

interface RequestFormViewProps {
  onOrderCreated: (order: MaintenanceOrder) => void;
}

function createInitialState(discipline: Discipline = 'predial'): MaintenanceFormState {
  return {
    discipline,
    unit: '',
    sectorLocation: '',
    requesterName: '',
    requesterContact: '',
    localSupervisor: '',
    buildingSpecialty: '',
    interventionType: 'Corretiva Programada',
    operationalImpact: 'Sem interrupção do atendimento',
    referencePoint: '',
    equipmentCategory: '',
    equipmentName: '',
    equipmentCustomName: '',
    serviceType: '',
    manufacturer: '',
    model: '',
    serialNumber: '',
    assetTag: '',
    equipmentCondition: '',
    hasBackupUnit: '',
    priority: 'Normal',
    title: '',
    description: '',
    accessNotes: '',
  };
}

export function RequestFormView({ onOrderCreated }: RequestFormViewProps) {
  const [form, setForm] = useState<MaintenanceFormState>(() =>
    createInitialState('predial')
  );
  const [errors, setErrors] = useState<
    Partial<Record<keyof MaintenanceFormState, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isPredial = form.discipline === 'predial';
  const baseEquipments = form.equipmentCategory
    ? MEDICAL_EQUIPMENTS_BY_CATEGORY[form.equipmentCategory] || []
    : [];
  const categoryEquipments = baseEquipments.some((item) =>
    item.startsWith('Outro')
  )
    ? baseEquipments
    : [...baseEquipments, 'Outro equipamento'];

  const selectedPriorityInfo =
    PRIORITY_MATRIX.find((p) => p.level === form.priority) || PRIORITY_MATRIX[1];

  const matchingPresets = QUICK_OCCURRENCE_PRESETS.filter(
    (p) => p.discipline === form.discipline
  );

  const isCustomEquipmentOption = (name: string) =>
    name === 'Outro equipamento' ||
    name === 'Outro Equipamento (Especificar na descrição)';

  const updateField = <K extends keyof MaintenanceFormState>(
    field: K,
    value: MaintenanceFormState[K]
  ) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'equipmentCategory') {
        next.equipmentName = '';
        next.equipmentCustomName = '';
      }
      if (
        field === 'equipmentName' &&
        !isCustomEquipmentOption(String(value))
      ) {
        next.equipmentCustomName = '';
      }
      return next;
    });

    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setSubmitError(null);
  };

  const handleDisciplineSwitch = (discipline: Discipline) => {
    setForm((prev) => ({
      ...createInitialState(discipline),
      unit: prev.unit,
      sectorLocation: prev.sectorLocation,
      requesterName: prev.requesterName,
      requesterContact: prev.requesterContact,
      localSupervisor: prev.localSupervisor,
    }));
    setErrors({});
    setSubmitError(null);
  };

  const applyPreset = (presetId: string) => {
    const found = QUICK_OCCURRENCE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;

    setForm((prev) => ({
      ...prev,
      discipline: found.discipline,
      buildingSpecialty: found.data.buildingSpecialty || prev.buildingSpecialty,
      interventionType: found.data.interventionType || prev.interventionType,
      operationalImpact: found.data.operationalImpact || prev.operationalImpact,
      equipmentCategory: found.data.equipmentCategory || prev.equipmentCategory,
      equipmentName: found.data.equipmentName || prev.equipmentName,
      equipmentCustomName: '',
      serviceType: found.data.serviceType || prev.serviceType,
      equipmentCondition: found.data.equipmentCondition || prev.equipmentCondition,
      hasBackupUnit: found.data.hasBackupUnit || prev.hasBackupUnit,
      priority: (found.data.priority as PriorityLevel) || prev.priority,
      title: found.data.title || prev.title,
      description: found.data.description || prev.description,
    }));
    setErrors({});
    setSubmitError(null);
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof MaintenanceFormState, string>> = {};
    let firstInvalid: keyof MaintenanceFormState | null = null;

    const fail = (field: keyof MaintenanceFormState, msg: string) => {
      nextErrors[field] = msg;
      if (!firstInvalid) firstInvalid = field;
    };

    if (!form.unit.trim()) fail('unit', 'Selecione ou informe a unidade.');
    if (!form.sectorLocation.trim())
      fail('sectorLocation', 'Selecione o setor, sala ou pavimento.');
    if (!form.requesterName.trim())
      fail('requesterName', 'Informe o nome do solicitante.');

    if (isPredial) {
      if (!form.buildingSpecialty.trim())
        fail('buildingSpecialty', 'Selecione a especialidade predial.');
    } else {
      if (!form.equipmentCategory.trim())
        fail('equipmentCategory', 'Selecione a categoria do equipamento.');
      if (!form.equipmentName.trim()) {
        fail('equipmentName', 'Selecione o equipamento médico.');
      } else if (
        form.equipmentName === 'Outro equipamento' &&
        !form.equipmentCustomName.trim()
      ) {
        fail('equipmentCustomName', 'Informe o nome do equipamento.');
      }
      if (!form.serviceType.trim())
        fail('serviceType', 'Selecione o tipo de serviço técnico.');
    }

    if (!form.title.trim())
      fail('title', 'Informe um título resumido para a ocorrência.');
    if (!form.description.trim())
      fail('description', 'Descreva os sintomas ou serviço necessário.');

    setErrors(nextErrors);

    if (firstInvalid) {
      setSubmitError('Verifique os campos obrigatórios destacados abaixo.');
      setTimeout(() => {
        const el = document.getElementById(`field-${firstInvalid}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
      }, 40);
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const resolvedEquipmentName = isCustomEquipmentOption(form.equipmentName)
        ? form.equipmentCustomName.trim() || form.equipmentName.trim()
        : form.equipmentName.trim();

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          equipmentName: resolvedEquipmentName,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Erro ao registrar solicitação.');
      }

      onOrderCreated(json.order as MaintenanceOrder);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Erro inesperado ao enviar solicitação.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (hasErr?: boolean) =>
    `w-full text-sm text-slate-900 bg-white border rounded-md px-3 py-2 min-h-[42px] focus:outline-none focus:ring-2 transition-colors ${
      hasErr
        ? 'border-red-600 bg-red-50/40 focus:ring-red-200'
        : 'border-slate-300 focus:border-[#0F4C81] focus:ring-[#0F4C81]/15'
    }`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Form Column */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 sm:p-7 space-y-6"
      >
        <div className="border-b border-slate-200 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Solicitação de Manutenção
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Registre chamados de infraestrutura predial ou equipamentos médicos e gere automaticamente a Ordem de Serviço para impressão.
          </p>
        </div>

        {/* Discipline Switcher */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            Selecione a frente de atendimento
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleDisciplineSwitch('predial')}
              className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                isPredial
                  ? 'border-[#0F4C81] bg-[#0F4C81]/[0.04]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div
                className={`p-2 rounded-md shrink-0 ${
                  isPredial
                    ? 'bg-[#0F4C81] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Manutenção Predial
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Elétrica, hidráulica, HVAC, alvenaria, cobertura e gases
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleDisciplineSwitch('equipamento_medico')}
              className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                !isPredial
                  ? 'border-[#0D9488] bg-[#0D9488]/[0.05]'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div
                className={`p-2 rounded-md shrink-0 ${
                  !isPredial
                    ? 'bg-[#0D9488] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Equipamentos Médicos
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Equipamentos médicos: corretiva, preventiva e calibração
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Quick Occurrence Presets */}
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#0F4C81]" />
            <span>Modelos rápidos de ocorrência (opcional):</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {matchingPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:border-[#0F4C81] hover:text-[#0F4C81] transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Section 01: Origin & Requester */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            01. Origem e Identificação do Solicitante
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="field-unit"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Unidade / Estabelecimento <span className="text-red-600">*</span>
              </label>
              <select
                id="field-unit"
                value={form.unit}
                onChange={(e) => updateField('unit', e.target.value)}
                className={inputClass(Boolean(errors.unit))}
              >
                <option value="">Selecione a unidade...</option>
                {HEALTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              {errors.unit ? (
                <p className="text-xs text-red-600 mt-1">{errors.unit}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="field-sectorLocation"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Setor / Sala / Pavimento <span className="text-red-600">*</span>
              </label>
              <select
                id="field-sectorLocation"
                value={form.sectorLocation}
                onChange={(e) => updateField('sectorLocation', e.target.value)}
                className={inputClass(Boolean(errors.sectorLocation))}
              >
                <option value="">Selecione o setor / sala / pavimento...</option>
                {SECTOR_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              {errors.sectorLocation ? (
                <p className="text-xs text-red-600 mt-1">{errors.sectorLocation}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="field-requesterName"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nome do Solicitante <span className="text-red-600">*</span>
              </label>
              <input
                id="field-requesterName"
                type="text"
                placeholder="Nome completo"
                value={form.requesterName}
                onChange={(e) => updateField('requesterName', e.target.value)}
                className={inputClass(Boolean(errors.requesterName))}
              />
              {errors.requesterName ? (
                <p className="text-xs text-red-600 mt-1">{errors.requesterName}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="field-requesterContact"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Telefone / Ramal / E-mail
              </label>
              <input
                id="field-requesterContact"
                type="text"
                placeholder="Ex.: Ramal 214 ou (43) 99999-0000"
                value={form.requesterContact}
                onChange={(e) => updateField('requesterContact', e.target.value)}
                className={inputClass(false)}
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="field-localSupervisor"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Responsável pelo acompanhamento no local (opcional)
              </label>
              <input
                id="field-localSupervisor"
                type="text"
                placeholder="Coordenação, enfermagem ou responsável pelo setor"
                value={form.localSupervisor}
                onChange={(e) => updateField('localSupervisor', e.target.value)}
                className={inputClass(false)}
              />
            </div>
          </div>
        </section>

        {/* Section 02: Dynamic Technical Specification */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            02. Detalhamento Técnico ({isPredial ? 'Infraestrutura Predial' : 'Equipamento Médico'})
          </h2>

          {isPredial ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="field-buildingSpecialty"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Especialidade Técnica <span className="text-red-600">*</span>
                </label>
                <select
                  id="field-buildingSpecialty"
                  value={form.buildingSpecialty}
                  onChange={(e) => updateField('buildingSpecialty', e.target.value)}
                  className={inputClass(Boolean(errors.buildingSpecialty))}
                >
                  <option value="">Selecione a especialidade...</option>
                  {BUILDING_SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
                {errors.buildingSpecialty ? (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.buildingSpecialty}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="field-interventionType"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tipo de Intervenção
                </label>
                <select
                  id="field-interventionType"
                  value={form.interventionType}
                  onChange={(e) => updateField('interventionType', e.target.value)}
                  className={inputClass(false)}
                >
                  {BUILDING_INTERVENTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="field-operationalImpact"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Impacto no Funcionamento
                </label>
                <select
                  id="field-operationalImpact"
                  value={form.operationalImpact}
                  onChange={(e) => updateField('operationalImpact', e.target.value)}
                  className={inputClass(false)}
                >
                  {OPERATIONAL_IMPACTS.map((imp) => (
                    <option key={imp} value={imp}>
                      {imp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="field-referencePoint"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Ponto de Referência / Quadro / Válvula
                </label>
                <input
                  id="field-referencePoint"
                  type="text"
                  placeholder="Ex.: Quadro QDC-02 próximo à recepção"
                  value={form.referencePoint}
                  onChange={(e) => updateField('referencePoint', e.target.value)}
                  className={inputClass(false)}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="field-equipmentCategory"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Categoria do Equipamento <span className="text-red-600">*</span>
                </label>
                <select
                  id="field-equipmentCategory"
                  value={form.equipmentCategory}
                  onChange={(e) => updateField('equipmentCategory', e.target.value)}
                  className={inputClass(Boolean(errors.equipmentCategory))}
                >
                  <option value="">Selecione a categoria...</option>
                  {EQUIPMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                {errors.equipmentCategory ? (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.equipmentCategory}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="field-equipmentName"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Equipamento Médico <span className="text-red-600">*</span>
                </label>
                <select
                  id="field-equipmentName"
                  disabled={!form.equipmentCategory}
                  value={form.equipmentName}
                  onChange={(e) => updateField('equipmentName', e.target.value)}
                  className={`${inputClass(Boolean(errors.equipmentName))} disabled:bg-slate-100 disabled:text-slate-500`}
                >
                  <option value="">
                    {form.equipmentCategory
                      ? 'Selecione o equipamento...'
                      : 'Escolha a categoria primeiro...'}
                  </option>
                  {categoryEquipments.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
                {errors.equipmentName ? (
                  <p className="text-xs text-red-600 mt-1">{errors.equipmentName}</p>
                ) : null}
              </div>

              {isCustomEquipmentOption(form.equipmentName) ? (
                <div className="sm:col-span-2">
                  <label
                    htmlFor="field-equipmentCustomName"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Especifique o Equipamento{' '}
                    {form.equipmentName === 'Outro equipamento' ? (
                      <span className="text-red-600">*</span>
                    ) : (
                      <span className="font-normal text-slate-500">
                        (opcional se informado na descrição)
                      </span>
                    )}
                  </label>
                  <input
                    id="field-equipmentCustomName"
                    type="text"
                    placeholder="Nome do equipamento médico"
                    value={form.equipmentCustomName}
                    onChange={(e) => updateField('equipmentCustomName', e.target.value)}
                    className={inputClass(Boolean(errors.equipmentCustomName))}
                  />
                  {errors.equipmentCustomName ? (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.equipmentCustomName}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="field-serviceType"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tipo de Serviço Técnico <span className="text-red-600">*</span>
                </label>
                <select
                  id="field-serviceType"
                  value={form.serviceType}
                  onChange={(e) => updateField('serviceType', e.target.value)}
                  className={inputClass(Boolean(errors.serviceType))}
                >
                  <option value="">Selecione o serviço...</option>
                  {EQUIPMENT_SERVICE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {errors.serviceType ? (
                  <p className="text-xs text-red-600 mt-1">{errors.serviceType}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="field-equipmentCondition"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Condição Atual do Equipamento
                </label>
                <select
                  id="field-equipmentCondition"
                  value={form.equipmentCondition}
                  onChange={(e) => updateField('equipmentCondition', e.target.value)}
                  className={inputClass(false)}
                >
                  <option value="">Selecione a condição...</option>
                  {EQUIPMENT_CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="field-manufacturer"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Fabricante / Marca
                </label>
                <input
                  id="field-manufacturer"
                  type="text"
                  placeholder="Ex.: Dixtal, Mindray, Cristófoli"
                  value={form.manufacturer}
                  onChange={(e) => updateField('manufacturer', e.target.value)}
                  className={inputClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="field-model"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Modelo
                </label>
                <input
                  id="field-model"
                  type="text"
                  placeholder="Ex.: Vitale 21, ePM 12"
                  value={form.model}
                  onChange={(e) => updateField('model', e.target.value)}
                  className={inputClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="field-assetTag"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nº de Patrimônio / TAG
                </label>
                <input
                  id="field-assetTag"
                  type="text"
                  placeholder="Ex.: PAT-004821"
                  value={form.assetTag}
                  onChange={(e) => updateField('assetTag', e.target.value)}
                  className={`${inputClass(false)} font-mono-tabular`}
                />
              </div>

              <div>
                <label
                  htmlFor="field-serialNumber"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nº de Série
                </label>
                <input
                  id="field-serialNumber"
                  type="text"
                  placeholder="Número de série do fabricante"
                  value={form.serialNumber}
                  onChange={(e) => updateField('serialNumber', e.target.value)}
                  className={`${inputClass(false)} font-mono-tabular`}
                />
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Existe equipamento reserva disponível na unidade?
                </span>
                <div className="flex flex-wrap gap-3">
                  {['Sim', 'Não', 'Não se aplica'].map((opt) => (
                    <label
                      key={opt}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                        form.hasBackupUnit === opt
                          ? 'border-[#0D9488] bg-[#0D9488]/5 text-[#0F172A] font-semibold'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="hasBackupUnit"
                        checked={form.hasBackupUnit === opt}
                        onChange={() => updateField('hasBackupUnit', opt)}
                        className="accent-[#0D9488]"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 03: Priority & Occurrence Description */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            03. Prioridade e Descrição da Ocorrência
          </h2>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Nível de Prioridade <span className="text-red-600">*</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRIORITY_MATRIX.map((item) => {
                const active = form.priority === item.level;
                return (
                  <label
                    key={item.level}
                    className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
                      active
                        ? 'border-[#0F4C81] bg-[#0F4C81]/[0.04]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="priority"
                      value={item.level}
                      checked={active}
                      onChange={() => updateField('priority', item.level)}
                      className="mt-0.5 accent-[#0F4C81]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        {item.level}
                      </div>
                      <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">
                        {item.hint}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="field-title"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Título Resumido do Problema <span className="text-red-600">*</span>
            </label>
            <input
              id="field-title"
              type="text"
              placeholder="Ex.: Autoclave não completa ciclo / Tomada sem energia na recepção"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className={inputClass(Boolean(errors.title))}
            />
            {errors.title ? (
              <p className="text-xs text-red-600 mt-1">{errors.title}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="field-description"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Descrição Detalhada dos Sintomas ou Serviço <span className="text-red-600">*</span>
            </label>
            <textarea
              id="field-description"
              rows={4}
              placeholder="Descreva o que está ocorrendo, códigos de erro exibidos, vazamentos, ruídos ou necessidade técnica..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              className={`${inputClass(Boolean(errors.description))} min-h-[100px] resize-y`}
            />
            {errors.description ? (
              <p className="text-xs text-red-600 mt-1">{errors.description}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="field-accessNotes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Janela de Atendimento / Restrições de Acesso (opcional)
            </label>
            <input
              id="field-accessNotes"
              type="text"
              placeholder="Ex.: Sala liberada após 14h00; procurar enfermeira responsável"
              value={form.accessNotes}
              onChange={(e) => updateField('accessNotes', e.target.value)}
              className={inputClass(false)}
            />
          </div>
        </section>

        {submitError ? (
          <div
            role="alert"
            className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md px-3.5 py-2.5"
          >
            {submitError}
          </div>
        ) : null}

        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setForm(createInitialState(form.discipline));
              setErrors({});
              setSubmitError(null);
            }}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Limpar Campos</span>
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 text-sm font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Registrando Ordem...'
                : 'Enviar Solicitação e Gerar Impressão'}
            </span>
          </button>
        </div>
      </form>

      {/* Right Summary Sidebar */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            Resumo da Solicitação
          </h2>

          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Frente técnica</dt>
              <dd className="font-semibold text-slate-900 text-right">
                {isPredial ? 'Manutenção Predial' : 'Equipamentos Médicos'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Prioridade</dt>
              <dd className="font-semibold text-[#0F4C81] text-right">
                {selectedPriorityInfo.level}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Unidade</dt>
              <dd className="font-medium text-slate-800 text-right truncate max-w-[190px]">
                {form.unit || 'Não selecionada'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">
                {isPredial ? 'Especialidade' : 'Equipamento'}
              </dt>
              <dd className="font-medium text-slate-800 text-right truncate max-w-[190px]">
                {isPredial
                  ? form.buildingSpecialty || 'Não definida'
                  : (isCustomEquipmentOption(form.equipmentName)
                      ? form.equipmentCustomName.trim() || form.equipmentName
                      : form.equipmentName) || 'Não definido'}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-slate-800">Fluxo após o envio:</div>
            <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
              <li>Geração automática do protocolo sequencial (<span className="font-mono-tabular">OS-2026-XXXX</span>).</li>
              <li>Abertura imediata da <strong>Versão para Impressão em A4</strong> para assinatura e acompanhamento em campo.</li>
              <li>Rastreamento em tempo real na aba <strong>Consultar Status</strong>.</li>
            </ol>
          </div>
        </div>
      </aside>
    </div>
  );
}

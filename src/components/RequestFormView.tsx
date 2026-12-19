import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Droplets,
  Flame,
  Heart,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Scale,
  Scan,
  Search,
  Send,
  Shield,
  Snowflake,
  Stethoscope,
  Sun,
  Syringe,
  UserCheck,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  BUILDING_INTERVENTION_TYPES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CONDITIONS,
  EQUIPMENT_SERVICE_TYPES,
  HEALTH_UNITS,
  OPERATIONAL_IMPACTS,
  PRIORITY_MATRIX,
} from '../data/catalog';
import {
  ALL_MEDICAL_EQUIPMENTS,
  MEDICAL_CATEGORY_META_BY_FULL,
  ROOM_ZONES,
  UBS_UPA_ROOMS,
  type RoomLocationItem,
  type RoomZone,
  type SearchableMedicalEquipment,
} from '../data/locationsCatalog';
import { compressOrderPhoto } from '../utils/imageCompressor';
import type {
  Discipline,
  MaintenanceFormState,
  MaintenanceOrder,
  OrderPhoto,
  PriorityLevel,
} from '../types/maintenance';

interface RequestFormViewProps {
  orders?: MaintenanceOrder[];
  onOrderCreated: (order: MaintenanceOrder) => void;
  onGoToStatus?: (protocol: string) => void;
  onOpenPrint?: (order: MaintenanceOrder) => void;
}

const REQUESTER_MEMORY_KEY = 'cambe_requester_memory_v1';
const DRAFT_STORAGE_KEY = 'cambe_request_draft_v2';

interface RequestDraft {
  discipline?: Discipline;
  priority?: PriorityLevel;
  symptomText?: string;
  referencePoint?: string;
  accessNotes?: string;
  medicoCustomName?: string;
  medicoAssetTag?: string;
  medicoManufacturer?: string;
  medicoModel?: string;
  medicoSerialNumber?: string;
}

function loadDraft(): RequestDraft {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as RequestDraft) : {};
  } catch {
    return {};
  }
}

interface RequesterMemory {
  unit: string;
  requesterName: string;
  requesterContact: string;
  localSupervisor: string;
}

function loadRequesterMemory(): RequesterMemory {
  try {
    const raw = localStorage.getItem(REQUESTER_MEMORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RequesterMemory>;
      return {
        unit: parsed.unit && HEALTH_UNITS.includes(parsed.unit) ? parsed.unit : 'ANA ROSA',
        requesterName: typeof parsed.requesterName === 'string' ? parsed.requesterName : '',
        requesterContact: typeof parsed.requesterContact === 'string' ? parsed.requesterContact : '',
        localSupervisor: typeof parsed.localSupervisor === 'string' ? parsed.localSupervisor : '',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    unit: 'ANA ROSA',
    requesterName: '',
    requesterContact: '',
    localSupervisor: '',
  };
}

function RoomIcon({ room, className = 'w-4 h-4' }: { room: RoomLocationItem; className?: string }) {
  const n = `${room.name} ${room.zone}`.toLowerCase();
  if (n.includes('vermelha') || n.includes('emergência')) return <Zap className={className} />;
  if (n.includes('vacina')) return <Syringe className={className} />;
  if (n.includes('odonto')) return <Heart className={className} />;
  if (n.includes('raio-x') || n.includes('imagem')) return <Scan className={className} />;
  if (n.includes('ecg') || n.includes('lab')) return <Activity className={className} />;
  if (n.includes('esterilização') || n.includes('cme')) return <Flame className={className} />;
  if (n.includes('inalação') || n.includes('gases')) return <Wind className={className} />;
  if (n.includes('isolamento') || n.includes('portaria')) return <Shield className={className} />;
  if (n.includes('sanitário') || n.includes('dml') || n.includes('lavagem')) return <Droplets className={className} />;
  if (n.includes('consultório')) return <Stethoscope className={className} />;
  if (n.includes('triagem') || n.includes('gerência') || n.includes('arquivo')) return <ClipboardList className={className} />;
  return <Building2 className={className} />;
}

function MedicalCategoryIcon({ shortCat, className = 'w-4 h-4' }: { shortCat: string; className?: string }) {
  switch (shortCat) {
    case 'Odontologia':
      return <Heart className={className} />;
    case 'Esterilização & CME':
      return <Flame className={className} />;
    case 'Refrigeração Científica':
      return <Snowflake className={className} />;
    case 'Cardiologia & Monitores':
      return <Activity className={className} />;
    case 'Urgência & Suporte à Vida':
      return <Zap className={className} />;
    case 'Inalação & O₂':
      return <Wind className={className} />;
    case 'Balanças & Antropometria':
      return <Scale className={className} />;
    case 'Iluminação & Ginecologia':
      return <Sun className={className} />;
    case 'Imagem & Raio-X':
      return <Scan className={className} />;
    case 'Outros':
      return <Wrench className={className} />;
    default:
      return <Stethoscope className={className} />;
  }
}

export function RequestFormView({
  orders = [],
  onOrderCreated,
  onGoToStatus,
  onOpenPrint,
}: RequestFormViewProps) {
  const initialMemory = useMemo(() => loadRequesterMemory(), []);
  const initialDraft = useMemo(() => loadDraft(), []);

  // Dual front
  const [discipline, setDiscipline] = useState<Discipline>(
    initialDraft.discipline === 'equipamento_medico' ? 'equipamento_medico' : 'predial'
  );

  // Requester memory
  const [unit, setUnit] = useState(initialMemory.unit);
  const [requesterName, setRequesterName] = useState(initialMemory.requesterName);
  const [requesterContact, setRequesterContact] = useState(initialMemory.requesterContact);
  const [localSupervisor, setLocalSupervisor] = useState(initialMemory.localSupervisor);
  const [editingProfile, setEditingProfile] = useState(
    !initialMemory.requesterName.trim()
  );

  // Quick protocol search
  const [quickProtocol, setQuickProtocol] = useState('');

  // Predial state
  const [predialZone, setPredialZone] = useState<RoomZone>('Todos');
  const [predialRoomSearch, setPredialRoomSearch] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<RoomLocationItem>(UBS_UPA_ROOMS[0]);
  const [selectedRoomItemIdx, setSelectedRoomItemIdx] = useState(0);
  const [interventionType, setInterventionType] = useState(BUILDING_INTERVENTION_TYPES[1]);
  const [operationalImpact, setOperationalImpact] = useState(OPERATIONAL_IMPACTS[0]);
  const [referencePoint, setReferencePoint] = useState(initialDraft.referencePoint || '');

  // Medical equipment state
  const [medicoCatFilter, setMedicoCatFilter] = useState<string>('Todos');
  const [medicoEquipSearch, setMedicoEquipSearch] = useState('');
  const [selectedEquip, setSelectedEquip] = useState<SearchableMedicalEquipment>(
    ALL_MEDICAL_EQUIPMENTS[0]
  );
  const [medicoCustomName, setMedicoCustomName] = useState(initialDraft.medicoCustomName || '');
  const [medicoSector, setMedicoSector] = useState(ALL_MEDICAL_EQUIPMENTS[0].sectors[0]);
  const [medicoRoomSearch, setMedicoRoomSearch] = useState('');
  const [medicoShowAllRooms, setMedicoShowAllRooms] = useState(false);
  const [medicoServiceType, setMedicoServiceType] = useState(EQUIPMENT_SERVICE_TYPES[0]);
  const [medicoCondition, setMedicoCondition] = useState(EQUIPMENT_CONDITIONS[0]);
  const [medicoHasBackup, setMedicoHasBackup] = useState('Não');
  const [medicoAssetTag, setMedicoAssetTag] = useState(initialDraft.medicoAssetTag || '');
  const [medicoManufacturer, setMedicoManufacturer] = useState(initialDraft.medicoManufacturer || '');
  const [medicoModel, setMedicoModel] = useState(initialDraft.medicoModel || '');
  const [medicoSerialNumber, setMedicoSerialNumber] = useState(initialDraft.medicoSerialNumber || '');
  const [showMedicoTechDetails, setShowMedicoTechDetails] = useState(false);

  // Occurrence common state
  const [priority, setPriority] = useState<PriorityLevel>(initialDraft.priority || 'Normal');
  const [symptomText, setSymptomText] = useState(initialDraft.symptomText || '');
  const [accessNotes, setAccessNotes] = useState(initialDraft.accessNotes || '');
  const [photos, setPhotos] = useState<OrderPhoto[]>([]);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Persist requester memory
  useEffect(() => {
    try {
      const payload: RequesterMemory = {
        unit,
        requesterName,
        requesterContact,
        localSupervisor,
      };
      localStorage.setItem(REQUESTER_MEMORY_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [unit, requesterName, requesterContact, localSupervisor]);

  // Auto-save form draft in sessionStorage
  useEffect(() => {
    try {
      const draft: RequestDraft = {
        discipline,
        priority,
        symptomText,
        referencePoint,
        accessNotes,
        medicoCustomName,
        medicoAssetTag,
        medicoManufacturer,
        medicoModel,
        medicoSerialNumber,
      };
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    discipline,
    priority,
    symptomText,
    referencePoint,
    accessNotes,
    medicoCustomName,
    medicoAssetTag,
    medicoManufacturer,
    medicoModel,
    medicoSerialNumber,
  ]);

  const isPredial = discipline === 'predial';
  const accentBg = isPredial ? 'bg-[#146C2E]' : 'bg-[#0f4f22]';
  const accentText = isPredial ? 'text-[#146C2E]' : 'text-[#0f4f22]';

  // Counts for Dual Front cards. Público não recebe a lista de OS:
  // as contagens vêm de GET /api/orders/public-summary. Com lista
  // (staff logado), conta localmente. Avisos de duplicidade por sala
  // abaixo só funcionam com a lista (staff); p/ público ficam vazios.
  const [publicSummary, setPublicSummary] = useState<{
    predialOpen: number;
    medicoOpen: number;
  } | null>(null);
  useEffect(() => {
    if (orders.length > 0) return;
    let cancelled = false;
    fetch('/api/orders/public-summary')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) {
          setPublicSummary({
            predialOpen: Number(json.predialOpen) || 0,
            medicoOpen: Number(json.medicoOpen) || 0,
          });
        }
      })
      .catch(() => {
        // Cards ficam em zero se a contagem pública falhar.
      });
    return () => {
      cancelled = true;
    };
  }, [orders.length]);
  const predialOpenCount = useMemo(
    () =>
      orders.length > 0
        ? orders.filter((o) => o.discipline === 'predial' && o.status !== 'Concluída').length
        : publicSummary?.predialOpen ?? 0,
    [orders, publicSummary]
  );
  const medicoOpenCount = useMemo(
    () =>
      orders.length > 0
        ? orders.filter((o) => o.discipline === 'equipamento_medico' && o.status !== 'Concluída').length
        : publicSummary?.medicoOpen ?? 0,
    [orders, publicSummary]
  );

  // Filtered rooms for Predial
  const filteredPredialRooms = useMemo(() => {
    const q = predialRoomSearch.trim().toLowerCase();
    return UBS_UPA_ROOMS.filter((r) => {
      const zoneOk = predialZone === 'Todos' || r.zone === predialZone;
      const textOk =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.items.some((it) => it.label.toLowerCase().includes(q));
      return zoneOk && textOk;
    });
  }, [predialZone, predialRoomSearch]);

  // Anti-duplicity check in Predial
  const openOrdersInSelectedRoom = useMemo(() => {
    return orders.filter(
      (o) =>
        o.discipline === 'predial' &&
        o.unit === unit &&
        o.status !== 'Concluída' &&
        (o.sectorLocation === selectedRoom.name ||
          selectedRoom.name.toLowerCase().includes(o.sectorLocation.toLowerCase()))
    );
  }, [orders, unit, selectedRoom]);

  // Filtered Medical Equipments (all 109)
  const filteredEquipments = useMemo(() => {
    const q = medicoEquipSearch.trim().toLowerCase();
    return ALL_MEDICAL_EQUIPMENTS.filter((eq) => {
      const catOk = medicoCatFilter === 'Todos' || eq.shortCategory === medicoCatFilter;
      const textOk =
        !q ||
        eq.label.toLowerCase().includes(q) ||
        eq.category.toLowerCase().includes(q) ||
        eq.shortCategory.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [medicoCatFilter, medicoEquipSearch]);

  // Filtered rooms for Medical Equipment location search
  const filteredMedicoRooms = useMemo(() => {
    const q = medicoRoomSearch.trim().toLowerCase();
    return UBS_UPA_ROOMS.filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.zone.toLowerCase().includes(q)
    );
  }, [medicoRoomSearch]);

  const hasRecentSameProblem = useMemo(() => {
    const targetSector = isPredial ? selectedRoom.name : medicoSector;
    return orders.some(
      (o) =>
        o.unit === unit &&
        o.discipline === discipline &&
        o.status !== 'Concluída' &&
        (o.sectorLocation === targetSector ||
          targetSector.toLowerCase().includes(o.sectorLocation.toLowerCase()))
    );
  }, [orders, unit, discipline, isPredial, selectedRoom.name, medicoSector]);

  const handleSelectFront = (next: Discipline) => {
    setDiscipline(next);
    setSubmitError(null);
    setVoiceMessage(null);
    if (next === 'predial') {
      setPriority('Normal');
    } else {
      setPriority(selectedEquip.defaultPriority);
    }
  };

  const handleSelectEquipment = (eq: SearchableMedicalEquipment) => {
    const prevChips = selectedEquip.symptoms || [];
    setSelectedEquip(eq);
    setMedicoSector(eq.sectors[0] || UBS_UPA_ROOMS[0].name);
    setPriority(eq.defaultPriority);
    setSymptomText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed || prevChips.includes(trimmed)) {
        return eq.symptoms[0] || '';
      }
      return prev;
    });
  };

  const handleVoiceDictation = () => {
    setVoiceMessage(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setVoiceMessage(
        'Ditado por voz não suportado neste navegador. Digite a descrição diretamente no campo.'
      );
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'pt-BR';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsRecording(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setSymptomText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setIsRecording(false);
        setVoiceMessage('Não foi possível capturar áudio. Verifique a permissão do microfone.');
      };
      recognition.onend = () => {
        setIsRecording(false);
      };
      recognition.start();
    } catch {
      setIsRecording(false);
      setVoiceMessage('Não foi possível iniciar o ditado por voz.');
    }
  };

  const handleQuickProtocolSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = quickProtocol.trim().toUpperCase();
    if (!cleaned) {
      setSubmitError('Digite ou cole um protocolo para rastrear (ex.: OS-2026-0001).');
      return;
    }
    if (!onGoToStatus) return;
    setSubmitError(null);
    onGoToStatus(cleaned);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!requesterName.trim()) {
      setEditingProfile(true);
      setSubmitError('Informe seu nome no bloco de identificação no topo antes de enviar.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!symptomText.trim()) {
      setSubmitError(
        isPredial
          ? 'Descreva o problema ou selecione um atalho rápido no Passo 3 antes de enviar.'
          : 'Descreva o sintoma ou selecione um atalho rápido antes de enviar.'
      );
      return;
    }

    const activeRoomItem =
      selectedRoom.items[selectedRoomItemIdx] || selectedRoom.items[0];
    const equipDisplayName = selectedEquip.label.includes('Outro Equipamento')
      ? medicoCustomName.trim() || 'Outro Equipamento Médico'
      : selectedEquip.label;

    const generatedTitle = isPredial
      ? `${activeRoomItem.label} — ${selectedRoom.name}${
          symptomText.trim() ? `: ${symptomText.trim().slice(0, 60)}` : ''
        }`
      : `${equipDisplayName}${
          symptomText.trim() ? ` — ${symptomText.trim().slice(0, 60)}` : ''
        }`;

    const generatedDescription = isPredial
      ? `${activeRoomItem.label} em ${selectedRoom.name} (${unit}). ${
          symptomText.trim() || 'Solicitação aberta via Mapa de Ambientes.'
        }`
      : `${equipDisplayName} localizado em ${medicoSector} (${unit}). ${
          symptomText.trim() || 'Equipamento com falha reportada via Engenharia Clínica.'
        }`;

    const payload: MaintenanceFormState = {
      discipline,
      unit,
      sectorLocation: isPredial ? selectedRoom.name : medicoSector,
      requesterName: requesterName.trim(),
      requesterContact: requesterContact.trim(),
      localSupervisor: localSupervisor.trim(),
      // Predial
      buildingSpecialty: activeRoomItem.specialty,
      interventionType,
      operationalImpact,
      referencePoint: referencePoint.trim(),
      // Equipamento Médico
      equipmentCategory: selectedEquip.category,
      equipmentName: selectedEquip.label,
      equipmentCustomName: medicoCustomName.trim(),
      serviceType: medicoServiceType,
      manufacturer: medicoManufacturer.trim(),
      model: medicoModel.trim(),
      serialNumber: medicoSerialNumber.trim(),
      assetTag: medicoAssetTag.trim(),
      equipmentCondition: medicoCondition,
      hasBackupUnit: medicoHasBackup,
      // Ocorrência
      priority,
      title: generatedTitle,
      description: generatedDescription,
      accessNotes: accessNotes.trim(),
      photos: photos.length > 0 ? photos : undefined,
    };

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.order) {
        setSubmitError(json.error || 'Erro ao registrar Ordem de Serviço.');
        return;
      }
      setSymptomText('');
      setReferencePoint('');
      setAccessNotes('');
      setPhotos([]);
      setPhotoError(null);
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      onOrderCreated(json.order as MaintenanceOrder);
    } catch {
      setSubmitError('Falha de comunicação com o servidor. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);
    const remaining = 3 - photos.length;
    if (remaining <= 0) {
      setPhotoError('Máximo de 3 fotos por solicitação.');
      return;
    }
    const selected = Array.from(files).slice(0, remaining);
    setIsCompressingPhoto(true);
    try {
      const compressed: OrderPhoto[] = [];
      for (const file of selected) {
        compressed.push(await compressOrderPhoto(file));
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Não foi possível processar a imagem.'
      );
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleClearForm = () => {
    setSymptomText('');
    setReferencePoint('');
    setAccessNotes('');
    setPriority(isPredial ? 'Normal' : selectedEquip.defaultPriority);
    setMedicoCustomName('');
    setMedicoAssetTag('');
    setMedicoManufacturer('');
    setMedicoModel('');
    setMedicoSerialNumber('');
    setPhotos([]);
    setPhotoError(null);
    setSubmitError(null);
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Dual Front Switcher + Memory Strip + Quick Protocol Search */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSelectFront('predial')}
            className={`text-left p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer ${
              isPredial
                ? 'border-[#146C2E] bg-[#146C2E]/8 shadow-xs'
                : 'border-slate-200 bg-[#f6f8f7] hover:border-[#146C2E]/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#146C2E] text-white flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm sm:text-base text-slate-900">
                  Manutenção Predial
                </div>
                <div className="text-xs text-slate-600 truncate">
                  Climatização, elétrica, hidráulica, telhado · Mapa de {UBS_UPA_ROOMS.length} salas
                </div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#146C2E]/12 text-[#146C2E] shrink-0">
              {predialOpenCount} abertas
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFront('equipamento_medico')}
            className={`text-left p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer ${
              !isPredial
                ? 'border-[#0f4f22] bg-[#146C2E]/8 shadow-xs'
                : 'border-slate-200 bg-[#f6f8f7] hover:border-[#0f4f22]/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#0f4f22] text-white flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm sm:text-base text-slate-900">
                  Equipamentos Médicos
                </div>
                <div className="text-xs text-slate-600 truncate">
                  Engenharia Clínica · {ALL_MEDICAL_EQUIPMENTS.length} aparelhos com triagem automática
                </div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#0f4f22]/12 text-[#0f4f22] shrink-0">
              {medicoOpenCount} abertas
            </span>
          </button>
        </div>

        {/* Memory Strip + Instant Protocol Paste */}
        <div className="pt-3 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#f6f8f7] border border-slate-200 text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-[#146C2E]" />
              <span>{unit}</span>
              <span>·</span>
              <span>{requesterName.trim() || 'Informe seu nome'}</span>
            </span>
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              className="text-xs font-semibold underline text-[#146C2E] hover:text-[#0f4f22] cursor-pointer"
            >
              {editingProfile ? 'Fechar identificação' : 'Trocar unidade / solicitante'}
            </button>
          </div>

          {onGoToStatus ? (
            <form onSubmit={handleQuickProtocolSubmit} className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={quickProtocol}
                  onChange={(e) => setQuickProtocol(e.target.value)}
                  placeholder="Colar protocolo (ex.: OS-2026-0001)"
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Rastrear
              </button>
            </form>
          ) : null}
        </div>

        {/* Collapsible Requester Profile Editor */}
        {editingProfile ? (
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#f6f8f7] p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Unidade de Saúde *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
              >
                {HEALTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Seu Nome Completo *
              </label>
              <input
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Ex.: Enf. Carla Mendes"
                className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Telefone / Ramal / E-mail
              </label>
              <input
                type="text"
                value={requesterContact}
                onChange={(e) => setRequesterContact(e.target.value)}
                placeholder="Ex.: (43) 3174-0210"
                className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Chefia / Responsável Local
              </label>
              <input
                type="text"
                value={localSupervisor}
                onChange={(e) => setLocalSupervisor(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Main Dual-Front Form Grid */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Workspace */}
        <div className="lg:col-span-8 space-y-4">
          {isPredial ? (
            /* =========================================================
               FRENTE 1: MANUTENÇÃO PREDIAL (Mapa de 52 Salas + Itens)
               ========================================================= */
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#146C2E] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Frente Predial · Passo 1: Onde está o problema?</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Todos os <strong>{UBS_UPA_ROOMS.length} ambientes</strong> de UBS e UPA / Pronto Atendimento em <strong>{unit}</strong>.
                  </p>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#146C2E]/10 text-[#146C2E] font-semibold">
                  {filteredPredialRooms.length} exibidos
                </span>
              </div>

              {/* Search Rooms */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={predialRoomSearch}
                  onChange={(e) => setPredialRoomSearch(e.target.value)}
                  placeholder="Buscar local... (ex.: Sala Vermelha, Sutura, Raio-X, Gesso, DML, Telhado)"
                  className="w-full pl-9 pr-14 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
                />
                {predialRoomSearch ? (
                  <button
                    type="button"
                    onClick={() => setPredialRoomSearch('')}
                    className="absolute right-3 top-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : null}
              </div>

              {/* Zone Filter Strip */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {ROOM_ZONES.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPredialZone(z)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                      predialZone === z
                        ? 'bg-[#146C2E] text-white border-[#146C2E]'
                        : 'bg-[#f6f8f7] border-slate-200 text-slate-600 hover:border-[#146C2E]/60'
                    }`}
                  >
                    {z}
                  </button>
                ))}
              </div>

              {/* Room Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                {filteredPredialRooms.length === 0 ? (
                  <div className="col-span-full text-xs text-slate-500 py-5 text-center">
                    Nenhum ambiente encontrado para "{predialRoomSearch}".
                  </div>
                ) : (
                  filteredPredialRooms.map((r) => {
                    const active = r.id === selectedRoom.id;
                    const openCnt = orders.filter(
                      (o) =>
                        o.discipline === 'predial' &&
                        o.unit === unit &&
                        o.status !== 'Concluída' &&
                        (o.sectorLocation === r.name ||
                          r.name.toLowerCase().includes(o.sectorLocation.toLowerCase()))
                    ).length;

                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedRoom(r);
                          setSelectedRoomItemIdx(0);
                        }}
                        className={`text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                          active
                            ? 'border-[#146C2E] bg-[#146C2E]/8'
                            : 'border-slate-200 bg-[#f6f8f7] hover:border-[#146C2E]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                              active ? 'bg-[#146C2E] text-white' : 'bg-[#146C2E]/10 text-[#146C2E]'
                            }`}
                          >
                            <RoomIcon room={r} className="w-4 h-4" />
                          </span>
                          {openCnt > 0 ? (
                            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700">
                              {openCnt} OS
                            </span>
                          ) : null}
                        </div>
                        <div className="font-bold text-xs mt-1.5 leading-snug text-slate-900">
                          {r.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">{r.zone}</div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Anti-duplicity warning (without exposing ticket details) */}
              {openOrdersInSelectedRoom.length > 0 ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
                  <div className="font-bold text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Já foi aberto um chamado recentemente para este mesmo ambiente nesta unidade.</span>
                  </div>
                  <p className="text-amber-900/80">
                    Verifique com a equipe local antes de enviar para evitar chamados duplicados.
                  </p>
                </div>
              ) : null}

              {/* Contextual Items in Room */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#146C2E]">
                  Passo 2: O que precisa de reparo em {selectedRoom.name}?
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedRoom.items.map((it, idx) => (
                    <button
                      key={it.label}
                      type="button"
                      onClick={() => setSelectedRoomItemIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        selectedRoomItemIdx === idx
                          ? 'bg-[#146C2E] text-white border-[#146C2E]'
                          : 'bg-[#f6f8f7] border-slate-200 text-slate-800 hover:border-[#146C2E]'
                      }`}
                    >
                      {it.label}
                    </button>
                  ))}
                </div>

                {/* Quick Intervention + Impact */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tipo de Intervenção
                    </label>
                    <select
                      value={interventionType}
                      onChange={(e) => setInterventionType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900"
                    >
                      {BUILDING_INTERVENTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Impacto no Atendimento
                    </label>
                    <select
                      value={operationalImpact}
                      onChange={(e) => setOperationalImpact(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900"
                    >
                      {OPERATIONAL_IMPACTS.map((imp) => (
                        <option key={imp} value={imp}>
                          {imp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* =========================================================
               FRENTE 2: EQUIPAMENTOS MÉDICOS (109 Equipamentos + Busca Sala)
               ========================================================= */
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#0f4f22] flex items-center gap-1.5">
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>Engenharia Clínica · Qual equipamento apresentou falha?</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Todos os <strong>{ALL_MEDICAL_EQUIPMENTS.length} equipamentos médicos</strong> ({EQUIPMENT_CATEGORIES.length} categorias) com triagem automática.
                  </p>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#146C2E]/10 text-[#0f4f22] font-semibold">
                  {filteredEquipments.length} exibidos
                </span>
              </div>

              {/* Equipment Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={medicoEquipSearch}
                  onChange={(e) => setMedicoEquipSearch(e.target.value)}
                  placeholder="Buscar equipamento... (ex.: autoclave, câmara de vacinas, DEA, oxímetro, balança, raio-x)"
                  className="w-full pl-9 pr-14 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0f4f22]"
                />
                {medicoEquipSearch ? (
                  <button
                    type="button"
                    onClick={() => setMedicoEquipSearch('')}
                    className="absolute right-3 top-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : null}
              </div>

              {/* 14 Category Filter Chips */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {['Todos', ...EQUIPMENT_CATEGORIES.map((c) => MEDICAL_CATEGORY_META_BY_FULL[c]?.short || 'Outros')].map(
                  (shortCat) => (
                    <button
                      key={shortCat}
                      type="button"
                      onClick={() => setMedicoCatFilter(shortCat)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                        medicoCatFilter === shortCat
                          ? 'bg-[#0f4f22] text-white border-[#0f4f22]'
                          : 'bg-[#f6f8f7] border-slate-200 text-slate-600 hover:border-[#0f4f22]/60'
                      }`}
                    >
                      {shortCat}
                    </button>
                  )
                )}
              </div>

              {/* Equipment Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {filteredEquipments.length === 0 ? (
                  <div className="col-span-full text-xs text-slate-500 py-5 text-center">
                    Nenhum equipamento encontrado para "{medicoEquipSearch}".
                  </div>
                ) : (
                  filteredEquipments.map((eq) => {
                    const active = eq.key === selectedEquip.key;
                    return (
                      <button
                        key={eq.key}
                        type="button"
                        onClick={() => handleSelectEquipment(eq)}
                        className={`text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                          active
                            ? 'border-[#0f4f22] bg-[#146C2E]/8'
                            : 'border-slate-200 bg-[#f6f8f7] hover:border-[#0f4f22]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                              active ? 'bg-[#0f4f22] text-white' : 'bg-[#0f4f22]/10 text-[#0f4f22]'
                            }`}
                          >
                            <MedicalCategoryIcon shortCat={eq.shortCategory} className="w-4 h-4" />
                          </span>
                          {eq.defaultPriority === 'Emergência' ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-700">
                              Crítico
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 truncate">
                              {eq.shortCategory}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-xs mt-1.5 leading-snug text-slate-900">
                          {eq.label}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedEquip.label.includes('Outro Equipamento') ? (
                <input
                  type="text"
                  value={medicoCustomName}
                  onChange={(e) => setMedicoCustomName(e.target.value)}
                  placeholder="Especifique o nome do equipamento médico..."
                  className="w-full px-3.5 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900"
                />
              ) : null}

              {/* Always-visible Room Search for "Em qual sala está o equipamento?" */}
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-700">
                    1. Em qual sala está o equipamento?{' '}
                    <strong className="text-[#0f4f22]">({medicoSector})</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMedicoShowAllRooms((prev) => !prev)}
                    className="text-xs font-semibold text-[#0f4f22] hover:underline cursor-pointer"
                  >
                    {medicoShowAllRooms
                      ? '▴ Recolher lista'
                      : `+ Ver todos os ${UBS_UPA_ROOMS.length} locais`}
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-2.5" />
                  <input
                    type="text"
                    value={medicoRoomSearch}
                    onChange={(e) => setMedicoRoomSearch(e.target.value)}
                    placeholder="Buscar sala/setor... (ex.: Sala Vermelha, Vacinas, Odonto, CME, Sutura, Raio-X)"
                    className="w-full pl-9 pr-14 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0f4f22]"
                  />
                  {medicoRoomSearch ? (
                    <button
                      type="button"
                      onClick={() => setMedicoRoomSearch('')}
                      className="absolute right-3 top-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Limpar
                    </button>
                  ) : null}
                </div>

                {medicoRoomSearch.trim() || medicoShowAllRooms ? (
                  <div className="p-2.5 rounded-xl bg-[#f6f8f7] border border-slate-200 space-y-1.5">
                    <div className="text-[11px] text-slate-500">
                      {filteredMedicoRooms.length} local(is) encontrado(s)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pr-1">
                      {filteredMedicoRooms.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setMedicoSector(r.name);
                            setMedicoRoomSearch('');
                            setMedicoShowAllRooms(false);
                          }}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-xs border transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                            medicoSector === r.name
                              ? 'bg-[#0f4f22] text-white border-[#0f4f22] font-bold'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-[#0f4f22]'
                          }`}
                        >
                          <RoomIcon room={r} className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{r.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">Sugeridas:</span>
                    {Array.from(new Set([medicoSector, ...selectedEquip.sectors])).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setMedicoSector(s)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          medicoSector === s
                            ? 'bg-[#0f4f22] text-white border-[#0f4f22]'
                            : 'bg-[#f6f8f7] border-slate-200 text-slate-800 hover:border-[#0f4f22]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Collapsible Technical Identity */}
              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMedicoTechDetails((prev) => !prev)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showMedicoTechDetails ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    Identificação Técnica Opcional (Patrimônio/TAG, Equipamento Reserva, Marca/Modelo)
                  </span>
                </button>

                {showMedicoTechDetails ? (
                  <div className="mt-2.5 p-3 rounded-xl bg-[#f6f8f7] border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={medicoAssetTag}
                      onChange={(e) => setMedicoAssetTag(e.target.value)}
                      placeholder="Nº Patrimônio / TAG"
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    />
                    <select
                      value={medicoHasBackup}
                      onChange={(e) => setMedicoHasBackup(e.target.value)}
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    >
                      <option value="Não">Equipamento reserva: Não possui</option>
                      <option value="Sim">Equipamento reserva: Sim, em uso</option>
                      <option value="Não aplicável">Equipamento reserva: Não aplicável</option>
                    </select>
                    <select
                      value={medicoServiceType}
                      onChange={(e) => setMedicoServiceType(e.target.value)}
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    >
                      {EQUIPMENT_SERVICE_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <select
                      value={medicoCondition}
                      onChange={(e) => setMedicoCondition(e.target.value)}
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    >
                      {EQUIPMENT_CONDITIONS.map((cond) => (
                        <option key={cond} value={cond}>
                          {cond}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={medicoManufacturer}
                      onChange={(e) => setMedicoManufacturer(e.target.value)}
                      placeholder="Fabricante / Marca (opcional)"
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    />
                    <input
                      type="text"
                      value={medicoModel}
                      onChange={(e) => setMedicoModel(e.target.value)}
                      placeholder="Modelo (opcional)"
                      className="px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    />
                    <input
                      type="text"
                      value={medicoSerialNumber}
                      onChange={(e) => setMedicoSerialNumber(e.target.value)}
                      placeholder="Nº de Série (opcional)"
                      className="sm:col-span-2 px-3 py-2 rounded-lg text-xs bg-white border border-slate-200 text-slate-900"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* Common Final Step: Symptom + Voice Dictation + Priority + Submit */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="space-y-2">
              <div className={`text-xs font-bold uppercase tracking-wider ${accentText}`}>
                {isPredial
                  ? 'Passo 3: Descreva o problema e a urgência'
                  : '2. Sintoma ou mensagem no visor (pode ditar por voz)'}
              </div>

              {!isPredial ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedEquip.symptoms.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setSymptomText(sym)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                        symptomText === sym
                          ? 'bg-[#0f4f22] text-white border-[#0f4f22]'
                          : 'bg-[#f6f8f7] border-slate-200 text-slate-800 hover:border-[#0f4f22]'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={symptomText}
                  onChange={(e) => setSymptomText(e.target.value)}
                  placeholder={
                    isPredial
                      ? 'Ex.: pingando sobre o balcão, tomada sem energia...'
                      : 'Ex.: erro E04 no aquecimento, alarme de temperatura...'
                  }
                  className="flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-[#f6f8f7] border border-slate-200 text-slate-900 focus:outline-none focus:border-[#146C2E]"
                />
                <button
                  type="button"
                  onClick={handleVoiceDictation}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
                    isRecording
                      ? 'border-red-500 bg-red-500/10 text-red-700 animate-pulse'
                      : 'border-[#146C2E]/40 bg-[#146C2E]/8 text-[#146C2E] hover:bg-[#146C2E]/15'
                  }`}
                >
                  {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isRecording ? 'Ouvindo...' : 'Ditar por voz'}</span>
                </button>
              </div>

              {voiceMessage ? (
                <p className="text-xs text-amber-700">{voiceMessage}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {isPredial ? (
                <input
                  type="text"
                  value={referencePoint}
                  onChange={(e) => setReferencePoint(e.target.value)}
                  placeholder="Ponto de referência / quadro / válvula (opcional)"
                  className="px-3 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900"
                />
              ) : null}
              <input
                type="text"
                value={accessNotes}
                onChange={(e) => setAccessNotes(e.target.value)}
                placeholder="Horário de acesso ou restrição na unidade (opcional)"
                className={`${isPredial ? '' : 'sm:col-span-2'} px-3 py-2 rounded-xl text-xs bg-[#f6f8f7] border border-slate-200 text-slate-900`}
              />
            </div>

            {/* Priority Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-600">Nível de Urgência</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PRIORITY_MATRIX.map((p) => (
                  <button
                    key={p.level}
                    type="button"
                    onClick={() => setPriority(p.level)}
                    title={p.hint}
                    className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      priority === p.level
                        ? 'border-[#146C2E] bg-[#146C2E]/10 ring-1 ring-[#146C2E]'
                        : 'border-slate-200 bg-[#f6f8f7] text-slate-700 hover:border-[#146C2E]/50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">{p.level}</div>
                    <div className="text-[10.5px] text-slate-500 leading-snug">{p.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Attachments (optional, up to 3 compressed JPEGs) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-600">
                  Fotos do problema (opcional · até 3)
                </div>
                <span className="text-[11px] text-slate-400">
                  Compressão automática para envio rápido
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 shrink-0"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                      }
                      aria-label={`Remover foto ${photo.name}`}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {photos.length < 3 ? (
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-[#f6f8f7] hover:border-[#146C2E] text-xs font-medium text-slate-700 cursor-pointer transition-colors">
                    <Camera className="w-4 h-4 text-[#146C2E]" />
                    <span>
                      {isCompressingPhoto ? 'Processando...' : 'Anexar foto'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isCompressingPhoto}
                      onChange={(e) => {
                        void handlePhotoUpload(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                ) : null}
              </div>
              {photoError ? (
                <p className="text-[11px] text-red-700 font-medium">{photoError}</p>
              ) : null}
            </div>

            {submitError ? (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#146C2E]" />
                <span>
                  Solicitante: <strong>{requesterName.trim() || 'Não informado'}</strong> · {unit}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearForm}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || isCompressingPhoto}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white ${accentBg} hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer shadow-xs`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Gerando OS...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>
                        {isPredial ? 'Abrir OS Predial + A4' : 'Abrir OS Equipamento + A4'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Summary + Recent Orders */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 self-start">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className={`text-xs font-bold uppercase tracking-wider ${accentText}`}>
              Resumo da Solicitação
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Frente</span>
                <span className="font-bold text-slate-900">
                  {isPredial ? 'Manutenção Predial' : 'Equipamentos Médicos'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Unidade</span>
                <span className="font-semibold text-slate-900">{unit}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Local / Sala</span>
                <span className="font-semibold text-slate-900 text-right">
                  {isPredial ? selectedRoom.name : medicoSector}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Item</span>
                <span className="font-semibold text-slate-900 text-right">
                  {isPredial
                    ? selectedRoom.items[selectedRoomItemIdx]?.label
                    : selectedEquip.label}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Urgência</span>
                <span className="font-bold text-slate-900">{priority}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#f6f8f7] border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#146C2E] shrink-0 mt-0.5" />
              <span>
                Ao enviar, você recebe a <strong>Folha A4 com Cartão-Protocolo + QR Code</strong> e o PDF é sincronizado com o <strong>Google Drive</strong>.
              </span>
            </div>
          </div>

          {hasRecentSameProblem ? (
            <div
              role="status"
              className="bg-amber-50 border border-amber-300/80 rounded-2xl p-4 space-y-1.5 shadow-2xs"
            >
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Chamado recente para o mesmo problema</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Já foi aberto um chamado recentemente para este mesmo local/problema nesta unidade. Confirme com a equipe local se ainda é necessário enviar outro.
              </p>
            </div>
          ) : null}
        </aside>
      </form>
    </div>
  );
}

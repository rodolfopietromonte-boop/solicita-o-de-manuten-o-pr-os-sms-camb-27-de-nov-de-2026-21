export type Discipline = 'predial' | 'equipamento_medico';

export type OrderStatus =
  | 'Recebida'
  | 'Em Triagem'
  | 'Em Execução'
  | 'Aguardando Peça'
  | 'Concluída';

export type PriorityLevel = 'Baixa' | 'Normal' | 'Alta' | 'Emergência';

export interface TimelineEvent {
  id: string;
  at: string;
  status: OrderStatus;
  actor: string;
  note: string;
}

export interface OrderPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

export interface MaintenanceOrder {
  protocol: string;
  createdAt: string;
  updatedAt: string;
  slaTarget: string;
  status: OrderStatus;
  discipline: Discipline;
  unit: string;
  sectorLocation: string;
  requesterName: string;
  requesterContact: string;
  localSupervisor: string;

  // Predial
  buildingSpecialty?: string;
  interventionType?: string;
  operationalImpact?: string;
  referencePoint?: string;

  // Equipamento Médico
  equipmentCategory?: string;
  equipmentName?: string;
  serviceType?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  assetTag?: string;
  equipmentCondition?: string;
  hasBackupUnit?: string;

  // Ocorrência
  priority: PriorityLevel;
  title: string;
  description: string;
  accessNotes: string;
  photos?: OrderPhoto[];

  // Execução
  assignedTechnician: string;
  timeline: TimelineEvent[];

  // Exclusão lógica (staff vê; público recebe 404)
  deletedAt?: string;
  deletedBy?: string;
  deletionReason?: string;
}

/**
 * Visão pública mínima da consulta por protocolo (GET /api/orders/:protocol
 * sem login). Nunca traz solicitante/contato, descrição, série/patrimônio,
 * supervisor local, notas de acesso nem fabricante/modelo.
 */
export interface PublicOrderView {
  protocol: string;
  title: string;
  unit: string;
  sectorLocation: string;
  discipline: Discipline;
  buildingSpecialty?: string;
  equipmentName?: string;
  priority: PriorityLevel;
  status: OrderStatus;
  assignedTechnician: string;
  createdAt: string;
  updatedAt: string;
  slaTarget: string;
  timeline: TimelineEvent[];
}

export interface MaintenanceFormState {
  discipline: Discipline;
  unit: string;
  sectorLocation: string;
  requesterName: string;
  requesterContact: string;
  localSupervisor: string;

  // Predial
  buildingSpecialty: string;
  interventionType: string;
  operationalImpact: string;
  referencePoint: string;

  // Equipamento Médico
  equipmentCategory: string;
  equipmentName: string;
  equipmentCustomName: string;
  serviceType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  assetTag: string;
  equipmentCondition: string;
  hasBackupUnit: string;

  // Ocorrência
  priority: PriorityLevel;
  title: string;
  description: string;
  accessNotes: string;
  photos?: OrderPhoto[];
}

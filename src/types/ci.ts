export type MaintenanceCategory =
  | 'eletrica'
  | 'hidrossanitaria'
  | 'calhaCobertura'
  | 'esquadrias'
  | 'civil'
  | 'outro';

export interface PublicUnit {
  id: string;
  name: string;
  address: string;
  defaultResponsible: string;
  phone?: string;
}

export interface LampadaItem {
  quant: string;
  rosca: string;
  tubular: string;
  plafon: string;
  outro: string;
}

export interface TomadaItem {
  quant: string;
  servico: '' | 'aumentar' | 'substituir';
  tipo: '' | 'sobrepor' | 'embutir';
}

export interface DisjuntorItem {
  quant: string;
  servico: '' | 'aumentar' | 'substituir';
  capacidade: '' | '10A' | '16A' | 'outro';
  capacidadeOutro?: string;
}

export interface VasoItem {
  quant: string;
  valvulaDescarga: string;
  caixaAcoplada: string;
  fixacaoVaso: string;
}

export interface TorneiraItem {
  quant: string;
  piaBancada: string;
  piaParede: string;
  jardim: string;
  lavatorio: string;
}

export interface FichaLevantamento {
  lampada: LampadaItem;
  tomada: TomadaItem;
  disjuntor: DisjuntorItem;
  vaso: VasoItem;
  torneira: TorneiraItem;
  outroServicoDetalhe: string;
  solicitadoAntes: '' | 'nao' | 'sim';
  solicitadoAntesCI: string;
  executadoAntesProblema: '' | 'nao' | 'sim';
  executadoAntesData: string;
  anexosTexto: string;
}

export interface AttachmentImage {
  id: string;
  name: string;
  dataUrl: string;
}

export interface CIDocumentData {
  id: string;
  numeroCI: string;
  idEciga?: string;
  dataExtenso: string;
  de: string;
  para: string;
  ac: string;
  proprioPublico: string;
  enderecoCompleto: string;
  responsavel: string;
  localExato: string;
  tiposManutencao: Record<MaintenanceCategory, boolean>;
  descricaoDetalhada: string;
  fechamento: string;
  assinanteNome: string;
  assinanteCargo: string;
  autoDescricao: boolean;
  ficha: FichaLevantamento;
  anexosImagens: AttachmentImage[];
}

export interface ServicePreset {
  id: string;
  label: string;
  summary: string;
  tipos: Partial<Record<MaintenanceCategory, boolean>>;
  defaultLocal?: string;
  buildDescription: (local: string) => string;
  fichaPatch?: Partial<FichaLevantamento>;
}

export type DriveSyncStatus = 'synced' | 'pending' | 'error';

export interface SavedCIHistoryItem {
  id: string;
  savedAt: string;
  createdBy?: string;
  pdfFileName?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  driveStatus?: DriveSyncStatus;
  driveError?: string;
  driveSyncedAt?: string;
  data: CIDocumentData;
}

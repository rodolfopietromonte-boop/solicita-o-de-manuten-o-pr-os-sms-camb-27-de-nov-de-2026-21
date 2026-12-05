import type { PriorityLevel } from '../types/maintenance';
import {
  EQUIPMENT_CATEGORIES,
  MEDICAL_EQUIPMENTS_BY_CATEGORY,
} from './catalog';

export type RoomZone =
  | 'Todos'
  | 'Recepção & Acesso'
  | 'Consultórios'
  | 'Urgência / UPA'
  | 'Procedimentos & Exames'
  | 'Farmácia & CME'
  | 'Administrativo & Plantão'
  | 'Infraestrutura & Externa';

export const ROOM_ZONES: RoomZone[] = [
  'Todos',
  'Recepção & Acesso',
  'Consultórios',
  'Urgência / UPA',
  'Procedimentos & Exames',
  'Farmácia & CME',
  'Administrativo & Plantão',
  'Infraestrutura & Externa',
];

export interface RoomLocationItem {
  id: string;
  name: string;
  zone: Exclude<RoomZone, 'Todos'>;
  items: Array<{
    label: string;
    specialty: string;
  }>;
}

export const UBS_UPA_ROOMS: RoomLocationItem[] = [
  // Recepção & Acesso
  {
    id: 'recepcao',
    name: 'Recepção / Balcão de Atendimento',
    zone: 'Recepção & Acesso',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Rede / Telefonia', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Balcão / Marcenaria', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'espera',
    name: 'Sala de Espera',
    zone: 'Recepção & Acesso',
    items: [
      { label: 'Ar-condicionado / Ventilador', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Longarinas / Mobiliário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Iluminação / Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'TV / Painel de Senha', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Infiltração / Forro', specialty: 'Forro e Gesso' },
    ],
  },
  {
    id: 'triagem',
    name: 'Sala de Acolhimento / Triagem',
    zone: 'Recepção & Acesso',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Pia / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Rede Lógica', specialty: 'Rede Lógica, Internet e Telefonia' },
    ],
  },
  {
    id: 'portaria',
    name: 'Guarita / Portaria / Controle de Acesso',
    zone: 'Recepção & Acesso',
    items: [
      { label: 'Portão / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Interfone / CFTV', specialty: 'Segurança e Combate a Incêndio (Extintores / CFTV)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Vidraçaria', specialty: 'Vidraçaria (Vidros e Espelhos)' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
    ],
  },
  {
    id: 'corredores',
    name: 'Corredores / Circulação',
    zone: 'Recepção & Acesso',
    items: [
      { label: 'Iluminação / Emergência', specialty: 'Elétrica e Iluminação' },
      { label: 'Piso / Rodapé', specialty: 'Alvenaria, Piso e Azulejos' },
      { label: 'Forro / Infiltração', specialty: 'Forro e Gesso' },
      { label: 'Extintores / Sinalização', specialty: 'Segurança e Combate a Incêndio (Extintores / CFTV)' },
      { label: 'Bate-maca / Pintura', specialty: 'Pintura' },
    ],
  },

  // Consultórios
  {
    id: 'cons-medico',
    name: 'Consultório Médico',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Torneira / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Armário / Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'cons-enf',
    name: 'Consultório de Enfermagem',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Marcenaria / Armário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'cons-gineco',
    name: 'Consultório Ginecológico',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Banheiro Anexo / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Pia / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
    ],
  },
  {
    id: 'cons-odonto',
    name: 'Consultório Odontológico',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Hidráulica / Esgoto Cadeira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Quadro', specialty: 'Elétrica e Iluminação' },
      { label: 'Bancada / Pia', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'cons-ped',
    name: 'Consultório Pediátrico',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Mobiliário / Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Pintura / Parede', specialty: 'Pintura' },
    ],
  },
  {
    id: 'cons-multi',
    name: 'Consultório Multiprofissional',
    zone: 'Consultórios',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Rede Lógica', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Forro / Pintura', specialty: 'Forro e Gesso' },
    ],
  },

  // Urgência / UPA
  {
    id: 'sala-vermelha',
    name: 'Sala de Emergência / Sala Vermelha',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Quadro Elétrico / No-break', specialty: 'Elétrica e Iluminação' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Iluminação Cirúrgica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta Dupla / Maca', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Pia / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
    ],
  },
  {
    id: 'sala-amarela',
    name: 'Sala Amarela / Estabilização',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Elétrica / Tomadas 220V', specialty: 'Elétrica e Iluminação' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Hidráulica / Pia', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Divisória / Cortina', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
    ],
  },
  {
    id: 'obs-adulto',
    name: 'Sala de Observação Adulto',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Tomadas Leito', specialty: 'Elétrica e Iluminação' },
      { label: 'Banheiro / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Bate-maca / Pintura', specialty: 'Pintura' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'obs-ped',
    name: 'Sala de Observação Pediátrica',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Proteção Tomada', specialty: 'Elétrica e Iluminação' },
      { label: 'Hidráulica / Pia', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Porta / Vidraçaria', specialty: 'Vidraçaria (Vidros e Espelhos)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
    ],
  },
  {
    id: 'isolamento',
    name: 'Sala de Isolamento',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Exaustão / Climatização', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Vedação de Porta / Visor', specialty: 'Vidraçaria (Vidros e Espelhos)' },
      { label: 'Banheiro / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
    ],
  },
  {
    id: 'sutura',
    name: 'Sala de Sutura / Pequenos Procedimentos',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Iluminação / Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Pia / Torneira Cirúrgica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Bancada / Armário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Piso / Revestimento', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },
  {
    id: 'gesso',
    name: 'Sala de Gesso / Ortopedia',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Caixa de Gesso / Entupimento', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Exaustão / Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'posto-enf',
    name: 'Posto de Enfermagem',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Bancada / Marcenaria', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Pia / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Rede Lógica', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
    ],
  },
  {
    id: 'rampa-samu',
    name: 'Desembarque de Ambulância / Rampa SAMU',
    zone: 'Urgência / UPA',
    items: [
      { label: 'Portão Automático / Acesso', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Cobertura / Calha', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: 'Iluminação Externa', specialty: 'Elétrica e Iluminação' },
      { label: 'Piso / Rampa', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },

  // Procedimentos & Exames
  {
    id: 'vacinas',
    name: 'Sala de Vacinas',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Circuito Exclusivo', specialty: 'Elétrica e Iluminação' },
      { label: 'Pia / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Porta / Vedação', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'curativos',
    name: 'Sala de Curativos',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Pia / Torneira / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Bancada / Armário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Piso / Azulejo', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },
  {
    id: 'medicacao',
    name: 'Sala de Procedimentos / Medicação',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Bancada / Divisória', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'inalacao',
    name: 'Sala de Nebulização / Inalação',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Ar-condicionado / Exaustão', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Pintura / Umidade', specialty: 'Pintura' },
    ],
  },
  {
    id: 'coleta',
    name: 'Sala de Coleta de Exames',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Pia / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'ecg',
    name: 'Sala de Eletrocardiograma (ECG)',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Elétrica / Aterramento', specialty: 'Elétrica e Iluminação' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Rede Lógica', specialty: 'Rede Lógica, Internet e Telefonia' },
    ],
  },
  {
    id: 'raiox',
    name: 'Sala de Raio-X / Imagem',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Porta Plumbífera / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Elétrica Trifásica', specialty: 'Elétrica e Iluminação' },
      { label: 'Forro / Infiltração', specialty: 'Forro e Gesso' },
    ],
  },
  {
    id: 'lab',
    name: 'Laboratório Clínico',
    zone: 'Procedimentos & Exames',
    items: [
      { label: 'Bancada / Pia / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / No-break', specialty: 'Elétrica e Iluminação' },
      { label: 'Exaustão', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
    ],
  },

  // Farmácia & CME
  {
    id: 'farmacia',
    name: 'Farmácia / Dispensação',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Ar-condicionado (Controle Temp.)', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Guichê / Vidraçaria', specialty: 'Vidraçaria (Vidros e Espelhos)' },
      { label: 'Prateleiras / Marcenaria', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Elétrica / Rede', specialty: 'Elétrica e Iluminação' },
      { label: 'Fechadura / Segurança', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'estoque-med',
    name: 'Estoque de Medicamentos / CAF',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Ar-condicionado / Umidade', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Infiltração / Telhado', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Prateleiras / Piso', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'cme-expurgo',
    name: 'CME - Expurgo / Lavagem',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Pia / Sifão / Entupimento', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Torneira / Pressão Água', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Exaustor / Ventilação', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Piso / Ralo', specialty: 'Alvenaria, Piso e Azulejos' },
      { label: 'Elétrica', specialty: 'Elétrica e Iluminação' },
    ],
  },
  {
    id: 'cme-esteril',
    name: 'CME - Esterilização',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Elétrica 220V / Disjuntor', specialty: 'Elétrica e Iluminação' },
      { label: 'Ar-condicionado / Exaustão', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Bancada / Armário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Hidráulica / Dreno', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
    ],
  },
  {
    id: 'descontaminacao',
    name: 'Sala de Lavagem / Descontaminação',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Chuveiro Lava-olhos / Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ralo / Esgoto', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Exaustão', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Revestimento', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },
  {
    id: 'necroterio',
    name: 'Necrotério / Sala de Óbito (UPA)',
    zone: 'Farmácia & CME',
    items: [
      { label: 'Refrigeração / Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Porta / Acesso Externo', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Hidráulica / Ralo', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
    ],
  },

  // Administrativo & Plantão
  {
    id: 'gerencia',
    name: 'Sala da Gerência / Coordenação',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Rede / Telefone', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Mobiliário / Armário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'acs',
    name: 'Sala dos ACS / Equipe',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Ar-condicionado / Ventilador', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Rede Lógica', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Mobiliário', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
    ],
  },
  {
    id: 'reunioes',
    name: 'Sala de Reuniões / Grupos',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Iluminação / Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta / Janela', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Forro / Pintura', specialty: 'Forro e Gesso' },
    ],
  },
  {
    id: 'arquivo',
    name: 'Sala de Arquivo / SAME',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Infiltração / Umidade', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Prateleiras / Estantes', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Dedetização / Pragas', specialty: "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água" },
    ],
  },
  {
    id: 'ti-rack',
    name: 'Sala de TI / Rack de Rede',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Ar-condicionado 24h', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Elétrica / No-break', specialty: 'Elétrica e Iluminação' },
      { label: 'Rede Lógica / Cabeamento', specialty: 'Rede Lógica, Internet e Telefonia' },
      { label: 'Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'conforto',
    name: 'Conforto Médico / Repouso de Plantão',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Ar-condicionado', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Banheiro / Chuveiro', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'copa',
    name: 'Copa / Cozinha / Refeitório',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Pia / Sifão / Torneira', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica / Tomadas', specialty: 'Elétrica e Iluminação' },
      { label: 'Armário / Bancada', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Dedetização / Pragas', specialty: "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água" },
    ],
  },
  {
    id: 'sanit-func',
    name: 'Sanitário / Vestiário de Funcionários',
    zone: 'Administrativo & Plantão',
    items: [
      { label: 'Chuveiro / Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Vaso / Descarga / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Ralo / Entupimento', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
    ],
  },

  // Infraestrutura & Externa
  {
    id: 'sanit-pub',
    name: 'Sanitário Público / Acessível',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Vaso / Descarga / Entupimento', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Torneira / Sifão', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Barra de Apoio / Acessibilidade', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Porta / Trava', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'almox',
    name: 'Almoxarifado',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Infiltração / Telhado', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Prateleiras', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Controle de Pragas', specialty: "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água" },
    ],
  },
  {
    id: 'dml',
    name: 'Depósito de Material de Limpeza (DML)',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Tanque / Torneira / Ralo', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ventilação / Exaustão', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Porta / Fechadura', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Piso / Azulejo', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },
  {
    id: 'rouparia',
    name: 'Rouparia / Lavanderia',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Hidráulica / Esgoto', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Elétrica 220V', specialty: 'Elétrica e Iluminação' },
      { label: 'Prateleiras', specialty: 'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)' },
      { label: 'Porta', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
    ],
  },
  {
    id: 'gases',
    name: 'Central de Gases Medicinais (O₂ / Ar)',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Abrigo / Serralheria / Grade', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Sinalização / Segurança', specialty: 'Segurança e Combate a Incêndio (Extintores / CFTV)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Cobertura / Telhado', specialty: 'Telhado, Calhas e Infiltrações' },
    ],
  },
  {
    id: 'maquinas',
    name: 'Casa de Máquinas / Compressores / Gerador',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Quadro Geral / Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Compressor / Dreno', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Ventilação / Grade', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Infiltração', specialty: 'Telhado, Calhas e Infiltrações' },
    ],
  },
  {
    id: 'residuos',
    name: 'Abrigo de Resíduos (Lixo)',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Porta / Tela / Vedação', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Ponto de Água / Ralo', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Iluminação', specialty: 'Elétrica e Iluminação' },
      { label: 'Dedetização', specialty: "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água" },
    ],
  },
  {
    id: 'telhado',
    name: "Telhado / Calhas / Caixa d'Água",
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Goteira / Telha Quebrada', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: 'Calha / Rufo Entupido', specialty: 'Telhado, Calhas e Infiltrações' },
      { label: "Bóia / Limpeza Caixa d'Água", specialty: "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água" },
      { label: 'Infiltração na Laje', specialty: 'Alvenaria, Piso e Azulejos' },
    ],
  },
  {
    id: 'externa',
    name: 'Área Externa / Estacionamento / Fachada',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Portão / Grade / Muro', specialty: 'Serralheria e Fechaduras (Portas / Janelas / Portões)' },
      { label: 'Iluminação Externa / Refletor', specialty: 'Elétrica e Iluminação' },
      { label: 'Roçagem / Jardinagem', specialty: 'Área Externa, Jardinagem e Roçagem' },
      { label: 'Calçada / Pavimentação', specialty: 'Alvenaria, Piso e Azulejos' },
      { label: 'Rede de Esgoto / Pluvial', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
    ],
  },
  {
    id: 'outro',
    name: 'Outro (Especificar na descrição)',
    zone: 'Infraestrutura & Externa',
    items: [
      { label: 'Elétrica', specialty: 'Elétrica e Iluminação' },
      { label: 'Hidráulica', specialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)' },
      { label: 'Climatização', specialty: 'Climatização (Ar-condicionado / Ventilação)' },
      { label: 'Serralheria / Alvenaria', specialty: 'Alvenaria, Piso e Azulejos' },
      { label: 'Outro Serviço Predial', specialty: 'Outros Serviços Prediais (Especificar na descrição)' },
    ],
  },
];

export interface MedicalCategoryMeta {
  short: string;
  defaultPriority: PriorityLevel;
  sectors: string[];
  symptoms: string[];
}

export const MEDICAL_CATEGORY_META_BY_FULL: Record<string, MedicalCategoryMeta> = {
  'Equipamentos Odontológicos (Cadeira / Compressor / Autoclave Odonto / Periféricos)': {
    short: 'Odontologia',
    defaultPriority: 'Alta',
    sectors: ['Consultório Odontológico', 'CME - Esterilização'],
    symptoms: ['Sem pressão / ar fraco', 'Não liga / falha elétrica', 'Vazamento de água ou ar', 'Peça / mangueira danificada'],
  },
  'Esterilização e CME (Autoclave / Seladora / Destilador / Lavadora)': {
    short: 'Esterilização & CME',
    defaultPriority: 'Alta',
    sectors: ['CME - Esterilização', 'CME - Expurgo / Lavagem', 'Consultório Odontológico'],
    symptoms: ['Não aquece / aborta ciclo', 'Vazando vapor na guarnição', 'Erro de pressão no painel', 'Porta não trava'],
  },
  'Refrigeração Científica (Câmara de Vacinas / Refrigerador de Medicamentos)': {
    short: 'Refrigeração Científica',
    defaultPriority: 'Emergência',
    sectors: ['Sala de Vacinas', 'Farmácia / Dispensação', 'Estoque de Medicamentos / CAF', 'Laboratório Clínico'],
    symptoms: ['Temperatura fora de 2°C–8°C', 'Alarme sonoro disparando', 'Porta não veda', 'Display / bateria sem leitura'],
  },
  'Sinais Vitais (Aparelho de Pressão / Oxímetro / Termômetro / Otoscópio)': {
    short: 'Sinais Vitais',
    defaultPriority: 'Normal',
    sectors: ['Sala de Acolhimento / Triagem', 'Consultório Médico', 'Consultório de Enfermagem', 'Posto de Enfermagem'],
    symptoms: ['Leitura imprecisa / descalibrado', 'Manguito / braçadeira vazando', 'Não liga / bateria', 'Cabo / sensor danificado'],
  },
  'Cardiologia e Monitorização (Eletrocardiógrafo ECG / Monitor Multiparamétrico / Sonar Fetal)': {
    short: 'Cardiologia & Monitores',
    defaultPriority: 'Alta',
    sectors: ['Sala de Emergência / Sala Vermelha', 'Sala de Eletrocardiograma (ECG)', 'Sala Amarela / Estabilização', 'Consultório Ginecológico'],
    symptoms: ['Cabo / sensor SpO2 ou ECG sem traçado', 'Tela apagada / travada', 'Manguito PNI não insufla', 'Bateria não segura carga'],
  },
  'Urgência e Suporte à Vida (Desfibrilador DEA / Ventilador / Bomba de Infusão / Aspirador)': {
    short: 'Urgência & Suporte à Vida',
    defaultPriority: 'Emergência',
    sectors: ['Sala de Emergência / Sala Vermelha', 'Sala Amarela / Estabilização', 'Sala de Observação Adulto', 'Sala de Observação Pediátrica'],
    symptoms: ['Erro no autoteste', 'Bateria não carrega', 'Alarme de obstrução / fluxo', 'Pás, cabos ou acessórios danificados'],
  },
  'Inalação e Oxigenoterapia (Nebulizador / Concentrador de O2 / Fluxômetro / Válvula)': {
    short: 'Inalação & O₂',
    defaultPriority: 'Alta',
    sectors: ['Sala de Nebulização / Inalação', 'Sala de Emergência / Sala Vermelha', 'Sala de Observação Adulto', 'Sala de Procedimentos / Medicação'],
    symptoms: ['Sem fluxo / baixa pressão', 'Vazamento na válvula / rosca', 'Compressor barulhento ou parado', 'Umidificador / mangueira quebrada'],
  },
  'Balanças e Antropometria (Balança Adulto / Pediátrica / Estadiômetro)': {
    short: 'Balanças & Antropometria',
    defaultPriority: 'Normal',
    sectors: ['Sala de Acolhimento / Triagem', 'Consultório Pediátrico', 'Consultório de Enfermagem'],
    symptoms: ['Descalibrada / peso incorreto', 'Visor não acende', 'Trava / régua quebrada', 'Necessita calibração RBC'],
  },
  'Iluminação Clínica e Ginecologia (Foco Clínico / Colposcópio / Maca Elétrica)': {
    short: 'Iluminação & Ginecologia',
    defaultPriority: 'Normal',
    sectors: ['Consultório Ginecológico', 'Sala de Sutura / Pequenos Procedimentos', 'Sala de Curativos'],
    symptoms: ['Lâmpada / LED queimado', 'Braço articulado frouxo', 'Motor / elevação não responde', 'Pedal ou controle com falha'],
  },
  'Fisioterapia e Reabilitação (TENS / Ultrassom / Laser)': {
    short: 'Fisioterapia',
    defaultPriority: 'Normal',
    sectors: ['Consultório Multiprofissional', 'Sala de Procedimentos / Medicação'],
    symptoms: ['Sem saída de corrente / cabeçote', 'Botões / visor com falha', 'Cabo / eletrodo rompido', 'Ajuste mecânico solto'],
  },
  'Laboratório e Coleta (Centrífuga / Microscópio / Glicosímetro)': {
    short: 'Laboratório & Coleta',
    defaultPriority: 'Alta',
    sectors: ['Laboratório Clínico', 'Sala de Coleta de Exames'],
    symptoms: ['Erro de leitura / calibração', 'Motor / rotação com vibração', 'Não aquece / temperatura instável', 'Trava / tampa danificada'],
  },
  'Diagnóstico por Imagem (Ultrassom Diagnóstico / Raio-X / Negatoscópio)': {
    short: 'Imagem & Raio-X',
    defaultPriority: 'Alta',
    sectors: ['Sala de Raio-X / Imagem', 'Consultório Médico'],
    symptoms: ['Falha no disparo / tubo', 'Imagem com artefato / ruído', 'Transdutor / cabo danificado', 'Lâmpada / fonte apagada'],
  },
  'Mobiliário Hospitalar e Transporte (Maca / Cadeira de Rodas / Suporte de Soro)': {
    short: 'Mobiliário Hospitalar',
    defaultPriority: 'Normal',
    sectors: ['Sala de Observação Adulto', 'Sala de Emergência / Sala Vermelha', 'Sala de Procedimentos / Medicação', 'Consultório Médico'],
    symptoms: ['Rodízio / freio travado ou quebrado', 'Grade / manivela solta', 'Estofado rasgado', 'Estrutura empenada / solda'],
  },
  'Outros Equipamentos Médicos / Assistenciais (Especificar na descrição)': {
    short: 'Outros',
    defaultPriority: 'Normal',
    sectors: ['Posto de Enfermagem', 'Sala de Procedimentos / Medicação'],
    symptoms: ['Equipamento inoperante', 'Falha intermitente', 'Necessita preventiva / calibração'],
  },
};

export interface SearchableMedicalEquipment {
  key: string;
  label: string;
  category: string;
  shortCategory: string;
  defaultPriority: PriorityLevel;
  sectors: string[];
  symptoms: string[];
}

export const ALL_MEDICAL_EQUIPMENTS: SearchableMedicalEquipment[] = EQUIPMENT_CATEGORIES.flatMap(
  (category) => {
    const meta = MEDICAL_CATEGORY_META_BY_FULL[category] ?? {
      short: 'Outros',
      defaultPriority: 'Normal' as PriorityLevel,
      sectors: ['Posto de Enfermagem'],
      symptoms: ['Equipamento inoperante'],
    };
    const items = MEDICAL_EQUIPMENTS_BY_CATEGORY[category] ?? [];
    return items.map((label, idx) => ({
      key: `${meta.short.toLowerCase().replace(/[^a-z0-9]/g, '')}-${idx}`,
      label,
      category,
      shortCategory: meta.short,
      defaultPriority: meta.defaultPriority,
      sectors: meta.sectors,
      symptoms: meta.symptoms,
    }));
  }
);

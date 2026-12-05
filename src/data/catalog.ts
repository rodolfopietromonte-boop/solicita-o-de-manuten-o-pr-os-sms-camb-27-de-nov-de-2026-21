import type { Discipline, OrderStatus, PriorityLevel } from '../types/maintenance';

export const HEALTH_UNITS = [
  '24 HORAS',
  'ALGACYR FERREIRA',
  'ALMOXARIFADO',
  'ANA ROSA',
  'CAF',
  'CAMBE II',
  'CAMBE IV',
  'CAPS ADULTO',
  'CAPS INFANTIL',
  'CENTRO',
  'CEOC',
  'CLINICA DO ANA ROSA',
  'CRISTAL',
  'CTA',
  'GUARANI',
  'INTERSAUDE',
  'LABORATORIO',
  'NOVO BANDEIRANTES',
  'POLICLINICA',
  'REABILITA',
  'SAD',
  'SAMU',
  'SANTO AMARO',
  'SÃO PAULO',
  'SECRETARIA DE SAUDE',
  'SILVINO',
  'UPA',
];

export const SECTOR_LOCATIONS = [
  'Recepção / Balcão de Atendimento',
  'Sala de Espera',
  'Sala de Acolhimento / Triagem',
  'Consultório Médico',
  'Consultório de Enfermagem',
  'Consultório Ginecológico',
  'Consultório Odontológico',
  'Consultório Multiprofissional',
  'Sala de Vacinas',
  'Sala de Curativos',
  'Sala de Procedimentos / Medicação',
  'Sala de Nebulização / Inalação',
  'Sala de Coleta de Exames',
  'Sala de Observação',
  'Sala de Emergência / Sala Vermelha',
  'Farmácia / Dispensação',
  'Estoque de Medicamentos',
  'CME - Expurgo / Lavagem',
  'CME - Esterilização',
  'Sala da Gerência / Coordenação',
  'Sala dos ACS / Equipe',
  'Sala de Reuniões / Grupos',
  'Sala de Arquivo',
  'Sala de TI / Rack de Rede',
  'Almoxarifado',
  'Depósito de Material de Limpeza (DML)',
  'Copa / Cozinha',
  'Sanitário Público',
  'Sanitário / Vestiário de Funcionários',
  'Abrigo de Resíduos (Lixo)',
  'Casa de Máquinas / Compressores',
  'Corredores / Circulação',
  'Área Externa / Estacionamento / Fachada',
  'Outro (Especificar na descrição)',
];

export const BUILDING_SPECIALTIES = [
  'Elétrica e Iluminação',
  'Hidráulica e Sanitária (Vazamentos / Entupimentos)',
  'Climatização (Ar-condicionado / Ventilação)',
  'Serralheria e Fechaduras (Portas / Janelas / Portões)',
  'Marcenaria e Mobiliário (Armários / Bancadas / Divisórias)',
  'Telhado, Calhas e Infiltrações',
  'Forro e Gesso',
  'Alvenaria, Piso e Azulejos',
  'Pintura',
  'Vidraçaria (Vidros e Espelhos)',
  'Rede Lógica, Internet e Telefonia',
  'Segurança e Combate a Incêndio (Extintores / CFTV)',
  'Área Externa, Jardinagem e Roçagem',
  "Dedetização / Controle de Pragas / Limpeza de Caixa d'Água",
  'Outros Serviços Prediais (Especificar na descrição)',
];

export const BUILDING_INTERVENTION_TYPES = [
  'Corretiva Emergencial',
  'Corretiva Programada',
  'Manutenção Preventiva',
  'Adequação / Pequena Reforma',
  'Inspeção Técnica',
];

export const OPERATIONAL_IMPACTS = [
  'Sem interrupção do atendimento',
  'Atendimento parcialmente restringido',
  'Risco à segurança / circulação',
  'Ambiente ou sala interditada',
];

export const EQUIPMENT_CATEGORIES = [
  'Equipamentos Odontológicos (Cadeira / Compressor / Autoclave Odonto / Periféricos)',
  'Esterilização e CME (Autoclave / Seladora / Destilador / Lavadora)',
  'Refrigeração Científica (Câmara de Vacinas / Refrigerador de Medicamentos)',
  'Sinais Vitais (Aparelho de Pressão / Oxímetro / Termômetro / Otoscópio)',
  'Cardiologia e Monitorização (Eletrocardiógrafo ECG / Monitor Multiparamétrico / Sonar Fetal)',
  'Urgência e Suporte à Vida (Desfibrilador DEA / Ventilador / Bomba de Infusão / Aspirador)',
  'Inalação e Oxigenoterapia (Nebulizador / Concentrador de O2 / Fluxômetro / Válvula)',
  'Balanças e Antropometria (Balança Adulto / Pediátrica / Estadiômetro)',
  'Iluminação Clínica e Ginecologia (Foco Clínico / Colposcópio / Maca Elétrica)',
  'Fisioterapia e Reabilitação (TENS / Ultrassom / Laser)',
  'Laboratório e Coleta (Centrífuga / Microscópio / Glicosímetro)',
  'Diagnóstico por Imagem (Ultrassom Diagnóstico / Raio-X / Negatoscópio)',
  'Mobiliário Hospitalar e Transporte (Maca / Cadeira de Rodas / Suporte de Soro)',
  'Outros Equipamentos Médicos / Assistenciais (Especificar na descrição)',
];

export const MEDICAL_EQUIPMENTS_BY_CATEGORY: Record<string, string[]> = {
  'Equipamentos Odontológicos (Cadeira / Compressor / Autoclave Odonto / Periféricos)': [
    'Cadeira Odontológica',
    'Equipo Odontológico (Pontas / Seringa Tríplice)',
    'Refletor Odontológico',
    'Unidade Auxiliar (Sugador / Cuspideira)',
    'Compressor Odontológico (Isento de Óleo)',
    'Bomba a Vácuo Odontológica',
    'Fotopolimerizador',
    'Ultrassom Odontológico / Jato de Bicarbonato',
    'Caneta de Alta Rotação / Micromotor / Contra-ângulo',
    'Aparelho de Raio-X Odontológico (Periapical)',
    'Câmara Escura / Reveladora Odontológica',
    'Amalgamador',
    'Localizador Apical',
    'Destilador de Água Odontológico',
    'Autoclave Odontológica (de Bancada)',
  ],
  'Esterilização e CME (Autoclave / Seladora / Destilador / Lavadora)': [
    'Autoclave Horizontal',
    'Autoclave Vertical',
    'Seladora de Grau Cirúrgico (Manual ou Contínua)',
    'Lavadora Ultrassônica',
    'Termodesinfectora',
    'Destilador de Água',
    'Incubadora para Teste Biológico',
  ],
  'Refrigeração Científica (Câmara de Vacinas / Refrigerador de Medicamentos)': [
    'Câmara de Conservação de Vacinas / Imunobiológicos',
    'Câmara de Conservação de Medicamentos / Termolábeis',
    'Refrigerador Científico / Laboratorial',
    'Freezer Científico (-20°C / -80°C)',
    'Termômetro Digital de Máxima e Mínima',
  ],
  'Sinais Vitais (Aparelho de Pressão / Oxímetro / Termômetro / Otoscópio)': [
    'Esfigmomanômetro Aneroide (Adulto / Infantil / Obeso)',
    'Esfigmomanômetro de Pedestal / Parede',
    'Esfigmomanômetro Digital',
    'Estetoscópio (Adulto / Pediátrico)',
    'Oxímetro de Pulso (Portátil / de Dedo)',
    'Oxímetro de Pulso de Mesa',
    'Termômetro Clínico Digital',
    'Termômetro Infravermelho (Sem Contato)',
    'Otoscópio',
    'Oftalmoscópio',
    'Lanterna Clínica',
    'Martelo de Reflexos',
  ],
  'Cardiologia e Monitorização (Eletrocardiógrafo ECG / Monitor Multiparamétrico / Sonar Fetal)': [
    'Eletrocardiógrafo (ECG)',
    'Monitor Multiparamétrico',
    'Detector Fetal (Sonar Doppler)',
    'Cardiotocógrafo',
    'Monitor de Pressão Não Invasiva (PNI)',
    'Capnógrafo',
  ],
  'Urgência e Suporte à Vida (Desfibrilador DEA / Ventilador / Bomba de Infusão / Aspirador)': [
    'Desfibrilador Externo Automático (DEA)',
    'Cardioversor / Desfibrilador Bifásico',
    'Ventilador Pulmonar / Respirador Mecânico',
    'Bomba de Infusão Volumétrica',
    'Bomba de Infusão de Seringa',
    'Aspirador de Secreções Cirúrgico / Elétrico',
    'Laringoscópio (Cabo e Lâminas)',
    'Reanimador Manual (Ambu)',
    'Carrinho de Emergência',
  ],
  'Inalação e Oxigenoterapia (Nebulizador / Concentrador de O2 / Fluxômetro / Válvula)': [
    'Nebulizador / Inalador Compressor (Individual)',
    'Nebulizador Ultrassônico',
    'Conjunto de Inalação Coletiva (Régua de Inalação)',
    'Concentrador de Oxigênio',
    'Fluxômetro de Oxigênio / Ar Comprimido',
    'Válvula Reguladora de Pressão para Cilindro',
    'Umidificador para Oxigenoterapia',
    'Vacuômetro (para Rede Canalizada)',
  ],
  'Balanças e Antropometria (Balança Adulto / Pediátrica / Estadiômetro)': [
    'Balança Antropométrica Mecânica (Adulto)',
    'Balança Antropométrica Digital (Adulto)',
    'Balança Pediátrica Mecânica',
    'Balança Pediátrica Digital',
    'Balança Plataforma / para Cadeirante / Obeso',
    'Estadiômetro de Parede ou Portátil',
    'Antropômetro Horizontal (Infantil)',
  ],
  'Iluminação Clínica e Ginecologia (Foco Clínico / Colposcópio / Maca Elétrica)': [
    'Foco Clínico de Pedestal (com Rodízios)',
    'Foco Clínico de Teto / Parede',
    'Colposcópio',
    'Mesa / Maca Ginecológica Manual',
    'Mesa / Maca Ginecológica Elétrica',
    'Cautério / Bisturi Elétrico (Ambulatorial)',
  ],
  'Fisioterapia e Reabilitação (TENS / Ultrassom / Laser)': [
    'Aparelho de TENS / FES (Eletroestimulador)',
    'Ultrassom Terapêutico',
    'Laser Terapêutico (Baixa Potência)',
    'Aparelho de Ondas Curtas',
    'Lâmpada de Infravermelho',
    'Turbilhão / Hidroterapia',
    'Paralelas / Escada de Canto / Espaldar',
  ],
  'Laboratório e Coleta (Centrífuga / Microscópio / Glicosímetro)': [
    'Centrífuga Laboratorial / Clínica',
    'Microscópio Binocular / Trinocular',
    'Agitador de Tubos (Vórtex) / Homogeneizador',
    'Glicosímetro (Medidor de Glicemia)',
    'Analisador Bioquímico / Hematológico',
    'Banho-Maria Laboratorial',
    'Estufa de Secagem / Esterilização',
    'Cadeira de Coleta de Sangue (com Braçadeira)',
  ],
  'Diagnóstico por Imagem (Ultrassom Diagnóstico / Raio-X / Negatoscópio)': [
    'Aparelho de Ultrassonografia (Ultrassom Diagnóstico)',
    'Transdutor de Ultrassom (Convexo / Linear / Endovaginal)',
    'Aparelho de Raio-X Fixo',
    'Aparelho de Raio-X Móvel',
    'Digitalizadora de Imagens (CR / DR)',
    'Negatoscópio (1, 2 ou 4 corpos)',
    'Avental / Protetor Plumbeo',
  ],
  'Mobiliário Hospitalar e Transporte (Maca / Cadeira de Rodas / Suporte de Soro)': [
    'Maca Clínica Fixa (de Exame)',
    'Maca de Transporte (com Grades e Rodízios)',
    'Cama Hospitalar Manual (Fawler)',
    'Cama Hospitalar Elétrica',
    'Cadeira de Rodas (Adulto / Obeso / Infantil)',
    'Cadeira de Banho / Higiênica',
    'Poltrona Hospitalar (Medicação / Coleta / Acompanhante)',
    'Suporte de Soro (de Pedestal ou de Teto)',
    'Escada de Dois Degraus',
    'Biombo Hospitalar',
    'Carro de Curativos / Carro Funcional',
  ],
  'Outros Equipamentos Médicos / Assistenciais (Especificar na descrição)': [
    'Outro Equipamento (Especificar na descrição)',
  ],
};

export const EQUIPMENT_SERVICE_TYPES = [
  'Manutenção Corretiva',
  'Manutenção Preventiva Programada',
  'Calibração Metrológica (RBC)',
  'Teste de Segurança Elétrica (IEC 60601)',
  'Substituição de Acessório / Sensor / Cabo',
  'Instalação / Comissionamento',
];

export const EQUIPMENT_CONDITIONS = [
  'Inoperante — equipamento parado',
  'Funcionamento intermitente / com falha',
  'Em uso com restrição ou alarme',
  'Operacional — necessita preventiva / calibração',
];

export const PRIORITY_MATRIX: Array<{
  level: PriorityLevel;
  hint: string;
}> = [
  {
    level: 'Baixa',
    hint: 'Melhorias, pintura ou itens sem impacto assistencial',
  },
  {
    level: 'Normal',
    hint: 'Falhas pontuais com alternativa de atendimento local',
  },
  {
    level: 'Alta',
    hint: 'Compromete fluxo da unidade ou equipamento relevante',
  },
  {
    level: 'Emergência',
    hint: 'Risco elétrico, vazamento crítico, suporte à vida ou rede de frio',
  },
];

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'Recebida',
  'Em Triagem',
  'Em Execução',
  'Aguardando Peça',
  'Concluída',
];

export interface QuickOccurrencePreset {
  id: string;
  label: string;
  discipline: Discipline;
  data: Record<string, string>;
}

export const QUICK_OCCURRENCE_PRESETS: QuickOccurrencePreset[] = [
  {
    id: 'preset-hvac',
    label: 'Ar-condicionado sem refrigerar',
    discipline: 'predial',
    data: {
      buildingSpecialty: 'Climatização (Ar-condicionado / Ventilação)',
      interventionType: 'Corretiva Programada',
      operationalImpact: 'Atendimento parcialmente restringido',
      priority: 'Alta',
      title: 'Split não refrigera e apresenta gotejamento na unidade interna',
      description:
        'Equipamento de climatização liga normalmente, porém insufla apenas ar ambiente e há acúmulo de condensado escorrendo pela parede.',
    },
  },
  {
    id: 'preset-hidraulica',
    label: 'Vazamento hidráulico / sifão',
    discipline: 'predial',
    data: {
      buildingSpecialty: 'Hidráulica e Sanitária (Vazamentos / Entupimentos)',
      interventionType: 'Corretiva Emergencial',
      operationalImpact: 'Risco à segurança / circulação',
      priority: 'Emergência',
      title: 'Vazamento ativo em tubulação sob pia do procedimento',
      description:
        'Conexão de engate flexível e sifão apresenta vazamento contínuo ao abrir o registro, molhando o piso da sala.',
    },
  },
  {
    id: 'preset-autoclave',
    label: 'Autoclave com falha de pressão',
    discipline: 'equipamento_medico',
    data: {
      equipmentCategory:
        'Esterilização e CME (Autoclave / Seladora / Destilador / Lavadora)',
      equipmentName: 'Autoclave Horizontal',
      serviceType: 'Manutenção Corretiva',
      equipmentCondition: 'Inoperante — equipamento parado',
      hasBackupUnit: 'Não',
      priority: 'Emergência',
      title: 'Autoclave aborta ciclo antes de atingir 134 °C',
      description:
        'Durante a fase de aquecimento, o painel exibe alarme de pressão insuficiente e interrompe a esterilização. Guarnição da porta apresenta ressecamento.',
    },
  },
  {
    id: 'preset-monitor',
    label: 'Monitor multiparamétrico / SpO2',
    discipline: 'equipamento_medico',
    data: {
      equipmentCategory:
        'Cardiologia e Monitorização (Eletrocardiógrafo ECG / Monitor Multiparamétrico / Sonar Fetal)',
      equipmentName: 'Monitor Multiparamétrico',
      serviceType: 'Substituição de Acessório / Sensor / Cabo',
      equipmentCondition: 'Em uso com restrição ou alarme',
      hasBackupUnit: 'Sim',
      priority: 'Alta',
      title: 'Falha intermitente na leitura de oximetria (SpO2) e PNI',
      description:
        'Sensor de oximetria perde traçado quando o cabo é movimentado e manguito adulto não mantém vedação durante insuflação.',
    },
  },
];

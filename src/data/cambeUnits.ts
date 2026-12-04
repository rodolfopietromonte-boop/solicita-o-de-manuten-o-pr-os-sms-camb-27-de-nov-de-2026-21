import { CIDocumentData, MaintenanceCategory, PublicUnit, ServicePreset } from '../types/ci';

export const DEFAULT_CAMBE_UNITS: PublicUnit[] = [
  {
    id: 'ubs-algacyr-ferreira',
    name: 'UBS Algacyr Ferreira',
    address: 'Rua Londrina, nº 50 (esquina com Rua Antonina)',
    defaultResponsible: '',
  },
  {
    id: 'ubs-ana-rosa',
    name: 'UBS Ana Rosa',
    address: 'Rua José Dellalibera, 1020 - Parque Residencial Ana Rosa',
    defaultResponsible: '',
  },
  {
    id: 'ubs-cambe-ii',
    name: 'UBS Cambé II',
    address: 'Rua Alício Francisco Mafra, nº 655 - Tarobá',
    defaultResponsible: '',
  },
  {
    id: 'ubs-cambe-iv',
    name: 'UBS Cambé IV',
    address: 'Rua Otaviano Rodrigues Filho, 50 - Conjunto Residencial Roberto Conceição',
    defaultResponsible: '',
  },
  {
    id: 'ubs-centro',
    name: 'UBS Centro',
    address: 'Rua Presidente Kennedy, 305 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'ubs-cristal',
    name: 'UBS Cristal',
    address: 'Rua Ônix, 250 - Conjunto Habitacional Cristal',
    defaultResponsible: 'Cristiane',
  },
  {
    id: 'ubs-guarani',
    name: 'UBS Guarani',
    address: 'Rua Vitória, 307 - Vila Guarani',
    defaultResponsible: '',
  },
  {
    id: 'ubs-novo-bandeirantes',
    name: 'UBS Novo Bandeirantes',
    address: 'Rua Sadamu Anami, 73 - Novo Bandeirantes',
    defaultResponsible: '',
  },
  {
    id: 'ubs-santo-amaro',
    name: 'UBS Santo Amaro',
    address: 'Rua Rio São Francisco, 550 - Jardim Santo Amaro',
    defaultResponsible: '',
  },
  {
    id: 'ubs-sao-paulo',
    name: 'UBS São Paulo',
    address: 'Rua Bernardino de Campos, 156 - Jardim São Paulo',
    defaultResponsible: '',
  },
  {
    id: 'ubs-silvino',
    name: 'UBS Silvino',
    address: 'Rua Antônio Raposo Tavares, 1.300',
    defaultResponsible: '',
  },
  {
    id: 'upa',
    name: 'UPA - Unidade de Pronto Atendimento',
    address: 'Rua Carajás, 479 - Jardim Tupi',
    defaultResponsible: '',
  },
  {
    id: 'unidade-24-horas',
    name: 'Unidade 24 Horas - Maria Anideje',
    address: 'Rua Antonina, 854 (esquina c/ Rua Londrina)',
    defaultResponsible: '',
  },
  {
    id: 'policlinica',
    name: 'Policlínica',
    address: 'Rua França, nº 988 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'caps-ii-adulto',
    name: 'CAPS II Adulto',
    address: 'Rua França, 1099 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'caps-infantil',
    name: 'CAPS Infantil',
    address: 'Rua Curitiba, 1067 - Vila Mesquita',
    defaultResponsible: '',
  },
  {
    id: 'ceoc',
    name: 'CEOC – Centro de Especialidades Odontológicas',
    address: 'Temporariamente: Rua Nilo Peçanha, 318 - Silvino',
    defaultResponsible: '',
  },
  {
    id: 'plantao-odontologico',
    name: 'Plantão Odontológico',
    address: 'Rua Otaviano Rodrigues Filho, 50 - Conjunto Residencial Roberto Conceição',
    defaultResponsible: '',
  },
  {
    id: 'clinica-da-mulher',
    name: 'Clínica da Mulher',
    address: 'Rua José Gomes Redondo, 35 - Parque Residencial Ana Rosa',
    defaultResponsible: '',
  },
  {
    id: 'unilac',
    name: 'UNILAC - Unidade de Lactação',
    address: 'Rua José Gomes Redondo, 35 - Parque Residencial Ana Rosa',
    defaultResponsible: '',
  },
  {
    id: 'cta',
    name: 'CTA - Centro de Testagem e Aconselhamento',
    address: 'Rua Holanda, nº 33 C, 67 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'reabilita',
    name: 'Reabilita - Espaço Municipal de Saúde e Reabilitação',
    address: 'Avenida Canadá, 1188 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'sad',
    name: 'SAD - Serviço de Atendimento Domiciliar',
    address: 'Rua Itamaraty, nº 647 - Cambé II',
    defaultResponsible: '',
  },
  {
    id: 'sede-secretaria-saude',
    name: 'Sede da Secretaria Municipal de Saúde Pública',
    address: 'Avenida Inglaterra, 1144 - Centro',
    defaultResponsible: '',
  },
  {
    id: 'complexo-taroba',
    name: 'Complexo Tarobá (SAMU / Ambulâncias / Laboratório)',
    address: 'Rua Naposeano Pedro Alves, 155 - Jardim Tarobá',
    defaultResponsible: '',
  },
  {
    id: 'logistica-almoxarifado',
    name: 'Logística em Saúde e Almoxarifado',
    address: 'Avenida Brasil, 1745 - Vila Salomé',
    defaultResponsible: '',
  },
  {
    id: 'caf',
    name: 'CAF - Central de Abastecimento Farmacêutico',
    address: 'Rua Alfredo Guizilini, nº 472 - Planalto Verde',
    defaultResponsible: '',
  },
  {
    id: 'base-operacional-cambe-ii',
    name: 'Base Operacional Cambé II',
    address: 'Rua Itamaraty, nº 647 - Cambé II',
    defaultResponsible: '',
  },
  {
    id: 'ouvidoria-da-saude',
    name: 'Ouvidoria da Saúde',
    address: 'Rua Pará, 154 - Centro',
    defaultResponsible: '',
  },
];

export const COMMON_LOCATIONS: string[] = [
  'Sala de puericultura',
  'Recepção',
  'Sala de vacina',
  'Consultório médico',
  'Consultório odontológico',
  'Sala de curativos',
  'Farmácia',
  'Banheiro de pacientes',
  'Banheiro de funcionários',
  'Copa / Cozinha',
  'Corredor',
  'Área externa / Calçada',
  'Telhado / Cobertura',
];

export const MAINTENANCE_TYPE_LABELS: { key: MaintenanceCategory; label: string }[] = [
  { key: 'eletrica', label: 'Elétrica' },
  { key: 'hidrossanitaria', label: 'Hidrossanitária' },
  { key: 'calhaCobertura', label: 'Calha/Cobertura' },
  { key: 'esquadrias', label: 'Esquadrias' },
  { key: 'civil', label: 'Civil' },
  { key: 'outro', label: 'Outro' },
];

const PT_BR_MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatCambéDate(date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = PT_BR_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return `Cambé, ${day} de ${month} de ${year}`;
}

export const SERVICE_PRESETS: ServicePreset[] = [
  {
    id: 'acabamento-ar',
    label: 'Acabamento pós-retirada de ar-condicionado',
    summary: 'Fechamento de furos, reparos e pintura',
    tipos: { esquadrias: true },
    defaultLocal: 'Sala de puericultura',
    buildDescription: (local: string) => {
      const loc = local.trim() || 'ambiente indicado';
      return `Considerando a solicitação da Coordenação da Unidade venho por meio deste solicitar a avaliação e a realização dos acabamentos necessários no local onde foi retirado o aparelho de ar-condicionado da ${loc.toLowerCase()}, incluindo o fechamento dos furos deixados pela instalação do equipamento, bem como os reparos e a pintura, se necessários, a fim de garantir a adequada conservação e o acabamento do ambiente.`;
    },
  },
  {
    id: 'iluminacao-lampadas',
    label: 'Troca de lâmpadas',
    summary: 'Substituição de lâmpadas queimadas ou reatores',
    tipos: { eletrica: true },
    buildDescription: (local: string) => {
      const loc = local.trim() || 'dependências da unidade';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação e a substituição das lâmpadas com defeito no(a) ${loc.toLowerCase()}, conforme quantitativo especificado na Ficha de Levantamento de Serviços anexa, visando restabelecer a adequada iluminação para o atendimento aos usuários e servidores.`;
    },
    fichaPatch: {
      lampada: { quant: '2', rosca: '', tubular: '2', plafon: '', outro: '' },
    },
  },
  {
    id: 'tomada-interruptor',
    label: 'Tomada / Interruptor',
    summary: 'Substituição ou ampliação de pontos elétricos',
    tipos: { eletrica: true },
    buildDescription: (local: string) => {
      const loc = local.trim() || 'ambiente indicado';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação técnica e o serviço de instalação/substituição de tomada ou interruptor no(a) ${loc.toLowerCase()}, conforme detalhamento na Ficha de Levantamento de Serviços anexa, garantindo a segurança das instalações elétricas e o pleno funcionamento dos equipamentos.`;
    },
    fichaPatch: {
      tomada: { quant: '1', servico: 'substituir', tipo: 'embutir' },
    },
  },
  {
    id: 'vazamento-hidraulico',
    label: 'Vazamento em vaso ou torneira',
    summary: 'Reparo hidrossanitário e vedação',
    tipos: { hidrossanitaria: true },
    defaultLocal: 'Banheiro de pacientes',
    buildDescription: (local: string) => {
      const loc = local.trim() || 'sanitário da unidade';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação e o reparo hidrossanitário necessário no(a) ${loc.toLowerCase()}, conforme especificado na Ficha de Levantamento de Serviços anexa, a fim de sanar o vazamento identificado, evitar desperdício de água e manter as condições de higiene do local.`;
    },
    fichaPatch: {
      torneira: { quant: '1', piaBancada: '', piaParede: '', jardim: '', lavatorio: '1' },
    },
  },
  {
    id: 'calha-infiltracao',
    label: 'Calha, telhado ou infiltração',
    summary: 'Limpeza de calhas e reparo de cobertura',
    tipos: { calhaCobertura: true },
    defaultLocal: 'Telhado / Cobertura',
    buildDescription: (local: string) => {
      const loc = local.trim() || 'cobertura da unidade';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar vistoria e manutenção na cobertura/calhas referente ao(à) ${loc.toLowerCase()}, realizando a limpeza, vedação e substituição de peças danificadas, se necessário, para conter infiltrações e preservar a estrutura predial.`;
    },
  },
  {
    id: 'porta-fechadura',
    label: 'Porta, fechadura ou janela',
    summary: 'Ajuste de esquadrias e ferragens',
    tipos: { esquadrias: true },
    buildDescription: (local: string) => {
      const loc = local.trim() || 'sala indicada';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação e o reparo na esquadria/fechadura localizada no(a) ${loc.toLowerCase()}, visando restabelecer o fechamento adequado e a segurança do ambiente.`;
    },
  },
  {
    id: 'reparo-civil',
    label: 'Reparo civil / Alvenaria / Pintura',
    summary: 'Reboco, piso, azulejo ou pintura',
    tipos: { civil: true },
    buildDescription: (local: string) => {
      const loc = local.trim() || 'ambiente indicado';
      return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação e execução de reparos civis no(a) ${loc.toLowerCase()}, contemplando recomposição de revestimento e acabamento necessários para manter a adequada conservação do imóvel.`;
    },
  },
];

export function buildAutoDescriptionFromState(data: CIDocumentData): string {
  const local = data.localExato.trim() ? data.localExato.trim().toLowerCase() : 'ambiente indicado';
  const items: string[] = [];
  const f = data.ficha;

  if (f.lampada.quant || f.lampada.rosca || f.lampada.tubular || f.lampada.plafon || f.lampada.outro) {
    const sub: string[] = [];
    if (f.lampada.rosca) sub.push(`rosca (${f.lampada.rosca})`);
    if (f.lampada.tubular) sub.push(`tubular (${f.lampada.tubular})`);
    if (f.lampada.plafon) sub.push(`plafon (${f.lampada.plafon})`);
    if (f.lampada.outro) sub.push(`outro (${f.lampada.outro})`);
    const q = f.lampada.quant ? `${f.lampada.quant} ` : '';
    items.push(`troca de ${q}lâmpada(s)${sub.length ? ` [${sub.join(', ')}]` : ''}`);
  }

  if (f.tomada.quant || f.tomada.servico || f.tomada.tipo) {
    const acao = f.tomada.servico === 'aumentar' ? 'ampliação/instalação' : 'substituição';
    const tipo = f.tomada.tipo ? ` de ${f.tomada.tipo}` : '';
    const q = f.tomada.quant ? `${f.tomada.quant} ` : '';
    items.push(`${acao} de ${q}tomada(s)/interruptor(es)${tipo}`);
  }

  if (f.disjuntor.quant || f.disjuntor.servico || f.disjuntor.capacidade) {
    const acao = f.disjuntor.servico === 'aumentar' ? 'aumento' : 'substituição';
    const cap =
      f.disjuntor.capacidade === 'outro'
        ? f.disjuntor.capacidadeOutro || 'outra capacidade'
        : f.disjuntor.capacidade;
    const q = f.disjuntor.quant ? `${f.disjuntor.quant} ` : '';
    items.push(`${acao} de ${q}disjuntor(es)${cap ? ` (${cap})` : ''}`);
  }

  if (f.vaso.quant || f.vaso.valvulaDescarga || f.vaso.caixaAcoplada || f.vaso.fixacaoVaso) {
    const sub: string[] = [];
    if (f.vaso.valvulaDescarga) sub.push('válvula de descarga');
    if (f.vaso.caixaAcoplada) sub.push('caixa acoplada');
    if (f.vaso.fixacaoVaso) sub.push('fixação do vaso');
    const q = f.vaso.quant ? `${f.vaso.quant} ` : '';
    items.push(`conserto/reparo de vazamento em ${q}vaso(s) sanitário(s)${sub.length ? ` (${sub.join(', ')})` : ''}`);
  }

  if (f.torneira.quant || f.torneira.piaBancada || f.torneira.piaParede || f.torneira.jardim || f.torneira.lavatorio) {
    const sub: string[] = [];
    if (f.torneira.piaBancada) sub.push('pia bancada');
    if (f.torneira.piaParede) sub.push('pia parede');
    if (f.torneira.jardim) sub.push('jardim');
    if (f.torneira.lavatorio) sub.push('lavatório');
    const q = f.torneira.quant ? `${f.torneira.quant} ` : '';
    items.push(`conserto/troca de ${q}torneira(s)${sub.length ? ` (${sub.join(', ')})` : ''}`);
  }

  if (f.outroServicoDetalhe.trim()) {
    items.push(f.outroServicoDetalhe.trim().replace(/\.$/, ''));
  }

  if (items.length > 0) {
    return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação e execução dos serviços de ${items.join(', ')} no(a) ${local}, conforme levantamento especificado na Ficha de Levantamento de Serviços anexa, a fim de garantir as condições adequadas de funcionamento, segurança e conservação do ambiente.`;
  }

  const tiposSelecionados = MAINTENANCE_TYPE_LABELS.filter((t) => data.tiposManutencao[t.key]).map((t) =>
    t.label.toLowerCase(),
  );
  const tipoTxt = tiposSelecionados.length > 0 ? `na área de ${tiposSelecionados.join(' e ')}` : 'predial';

  return `Considerando a solicitação da Coordenação da Unidade, venho por meio deste solicitar a avaliação técnica e a realização da manutenção ${tipoTxt} necessária no(a) ${local}, a fim de garantir a adequada conservação, segurança e pleno funcionamento do ambiente.`;
}

export function createDefaultCIData(nextNumber = '589/2026'): CIDocumentData {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    numeroCI: nextNumber,
    dataExtenso: formatCambéDate(new Date()),
    de: 'ALMOXARIFADO - SECRETARIA DE SAÚDE',
    para: 'SECRETARIA DE SERVIÇOS PÚBLICOS',
    ac: 'DEPARTAMENTO DE MANUTENÇÃO DE PRÓPRIOS PÚBLICOS',
    proprioPublico: 'Ubs Cristal',
    enderecoCompleto: 'Rua Ônix, 250 - Conjunto Habitacional Cristal',
    responsavel: 'Cristiane',
    localExato: 'Sala de puericultura',
    tiposManutencao: {
      eletrica: false,
      hidrossanitaria: false,
      calhaCobertura: false,
      esquadrias: true,
      civil: false,
      outro: false,
    },
    descricaoDetalhada:
      'Considerando a solicitação da Coordenação da Unidade venho por meio deste solicitar a avaliação e a realização dos acabamentos necessários no local onde foi retirado o aparelho de ar-condicionado da sala de puericultura, incluindo o fechamento dos furos deixados pela instalação do equipamento, bem como os reparos e a pintura, se necessários, a fim de garantir a adequada conservação e o acabamento do ambiente.',
    fechamento: 'Permanecemos à disposição para quaisquer esclarecimentos que se façam necessários.',
    assinanteNome: 'Dhouglas Henrique Leiria Souza',
    assinanteCargo: 'Chefe de divisão de Almoxarifado e Manutenção',
    autoDescricao: false,
    ficha: {
      lampada: { quant: '', rosca: '', tubular: '', plafon: '', outro: '' },
      tomada: { quant: '', servico: '', tipo: '' },
      disjuntor: { quant: '', servico: '', capacidade: '', capacidadeOutro: '' },
      vaso: { quant: '', valvulaDescarga: '', caixaAcoplada: '', fixacaoVaso: '' },
      torneira: { quant: '', piaBancada: '', piaParede: '', jardim: '', lavatorio: '' },
      outroServicoDetalhe: '',
      solicitadoAntes: '',
      solicitadoAntesCI: '',
      executadoAntesProblema: '',
      executadoAntesData: '',
      anexosTexto: '',
    },
    anexosImagens: [],
  };
}

export function createBlankCIData(nextNumber: string): CIDocumentData {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    numeroCI: nextNumber,
    dataExtenso: formatCambéDate(new Date()),
    de: 'ALMOXARIFADO - SECRETARIA DE SAÚDE',
    para: 'SECRETARIA DE SERVIÇOS PÚBLICOS',
    ac: 'DEPARTAMENTO DE MANUTENÇÃO DE PRÓPRIOS PÚBLICOS',
    proprioPublico: '',
    enderecoCompleto: '',
    responsavel: '',
    localExato: '',
    tiposManutencao: {
      eletrica: false,
      hidrossanitaria: false,
      calhaCobertura: false,
      esquadrias: false,
      civil: false,
      outro: false,
    },
    descricaoDetalhada: '',
    fechamento: 'Permanecemos à disposição para quaisquer esclarecimentos que se façam necessários.',
    assinanteNome: 'Dhouglas Henrique Leiria Souza',
    assinanteCargo: 'Chefe de divisão de Almoxarifado e Manutenção',
    autoDescricao: true,
    ficha: {
      lampada: { quant: '', rosca: '', tubular: '', plafon: '', outro: '' },
      tomada: { quant: '', servico: '', tipo: '' },
      disjuntor: { quant: '', servico: '', capacidade: '', capacidadeOutro: '' },
      vaso: { quant: '', valvulaDescarga: '', caixaAcoplada: '', fixacaoVaso: '' },
      torneira: { quant: '', piaBancada: '', piaParede: '', jardim: '', lavatorio: '' },
      outroServicoDetalhe: '',
      solicitadoAntes: 'nao',
      solicitadoAntesCI: '',
      executadoAntesProblema: 'nao',
      executadoAntesData: '',
      anexosTexto: '',
    },
    anexosImagens: [],
  };
}

export function incrementCINumber(current: string): string {
  const match = current.trim().match(/^(\d+)(\/.*)?$/);
  if (!match) {
    const year = new Date().getFullYear();
    return `1/${year}`;
  }
  const num = parseInt(match[1], 10) + 1;
  const suffix = match[2] || `/${new Date().getFullYear()}`;
  return `${num}${suffix}`;
}

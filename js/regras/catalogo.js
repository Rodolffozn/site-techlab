// Etapa 07 | Catálogo: formato interno normalizado e filtros por tipo.
import { hojeISO } from './utilidades.js';

export const TIPOS = ['CPU', 'Placa-mãe', 'RAM', 'GPU', 'SSD', 'HD', 'Fonte', 'Gabinete', 'Cooler', 'Monitor', 'Rede', 'Periférico'];

// Filtros e campos técnicos relevantes por tipo (Etapa 07, passo 06)
export const CAMPOS_POR_TIPO = {
  'CPU': [['socket', 'Socket', 'texto'], ['tdp_w', 'Potência (W)', 'numero'], ['nucleos', 'Núcleos', 'numero'], ['video_integrado', 'Vídeo integrado', 'booleano'], ['memoria_suportada', 'Memórias suportadas (ex.: DDR4, DDR5)', 'lista']],
  'Placa-mãe': [['socket', 'Socket', 'texto'], ['chipset', 'Chipset', 'texto'], ['memoria', 'Memória (DDR4/DDR5)', 'texto'], ['slots_memoria', 'Slots de memória', 'numero'], ['memoria_max_gb', 'Memória máxima (GB)', 'numero'], ['formato', 'Formato (ATX, Micro-ATX, Mini-ITX)', 'texto'], ['m2_nvme', 'Portas M.2 NVMe', 'numero'], ['sata', 'Portas SATA', 'numero'], ['cpus_suportadas', 'CPUs suportadas (lista do fabricante)', 'lista']],
  'RAM': [['tecnologia', 'Tecnologia (DDR4/DDR5)', 'texto'], ['capacidade_gb', 'Capacidade total (GB)', 'numero'], ['modulos', 'Quantidade de pentes', 'numero'], ['frequencia_mts', 'Frequência (MT/s)', 'numero']],
  'GPU': [['consumo_w', 'Consumo (W)', 'numero'], ['fonte_recomendada_w', 'Fonte recomendada (W)', 'numero'], ['comprimento_mm', 'Comprimento (mm)', 'numero'], ['slots', 'Espessura (slots)', 'numero'], ['conectores', 'Conectores de energia', 'lista']],
  'SSD': [['interface', 'Interface (M.2 NVMe ou SATA)', 'texto'], ['capacidade_gb', 'Capacidade (GB)', 'numero']],
  'HD': [['interface', 'Interface', 'texto'], ['capacidade_gb', 'Capacidade (GB)', 'numero'], ['rpm', 'Rotação (RPM)', 'numero']],
  'Fonte': [['potencia_w', 'Potência (W)', 'numero'], ['conectores', 'Conectores', 'lista'], ['formato', 'Formato', 'texto']],
  'Gabinete': [['formatos_placa', 'Formatos de placa aceitos', 'lista'], ['gpu_max_mm', 'GPU máxima (mm)', 'numero'], ['slots_expansao', 'Slots de expansão', 'numero']],
  'Cooler': [['sockets', 'Sockets compatíveis', 'lista'], ['altura_mm', 'Altura (mm)', 'numero']],
  'Monitor': [['polegadas', 'Tamanho (pol.)', 'numero'], ['resolucao', 'Resolução', 'texto'], ['entradas', 'Entradas de vídeo', 'lista']],
  'Rede': [['padrao', 'Padrão', 'texto'], ['interface', 'Interface', 'texto']],
  'Periférico': [['interface', 'Interface', 'texto']]
};

/** Converte valor digitado no tipo certo (unidades padronizadas). */
export function converterCampo(tipoCampo, valor) {
  if (valor === undefined || valor === null || String(valor).trim() === '') return undefined;
  if (tipoCampo === 'numero') {
    const n = Number(String(valor).replace(',', '.').replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : undefined;
  }
  if (tipoCampo === 'booleano') return valor === true || /^(sim|s|true|1)$/i.test(String(valor).trim());
  if (tipoCampo === 'lista') return Array.isArray(valor) ? valor : String(valor).split(',').map((x) => x.trim()).filter(Boolean);
  return String(valor).trim();
}

/**
 * Formato interno único (Etapa 07, passo 04). Qualquer fonte (cadastro manual,
 * API autorizada, demonstração) passa por aqui antes de ser exibida ou salva.
 */
export function normalizarItem(bruto, fonte) {
  const tipo = TIPOS.find((t) => t.toLowerCase() === String(bruto.tipo || '').toLowerCase());
  const caracteristicas = {};
  for (const [k, , tp] of CAMPOS_POR_TIPO[tipo] || []) {
    const v = converterCampo(tp, (bruto.caracteristicas || {})[k]);
    if (v !== undefined) caracteristicas[k] = v;
  }
  return {
    tipo: tipo || null,
    fabricante: String(bruto.fabricante || '').trim(),
    modelo: String(bruto.modelo || '').trim(),
    codigo_fabricante: bruto.codigo_fabricante ? String(bruto.codigo_fabricante).trim() : null,
    gtin: bruto.gtin ? String(bruto.gtin).replace(/\D/g, '') || null : null,
    caracteristicas,
    imagem_url: bruto.imagem_url || null,
    fonte: fonte || bruto.fonte || 'cadastro_local',
    fonte_ficticia: !!bruto.fonte_ficticia,
    atualizado_em: bruto.atualizado_em || hojeISO()
  };
}

export function validarItem(item) {
  const erros = {};
  if (!item.tipo) erros.tipo = 'Escolha o tipo.';
  if (item.fabricante.length < 2) erros.fabricante = 'Informe o fabricante.';
  if (item.modelo.length < 1) erros.modelo = 'Informe o modelo.';
  if (item.gtin && !/^\d{8,14}$/.test(item.gtin)) erros.gtin = 'GTIN tem de 8 a 14 dígitos.';
  return erros;
}

/** Busca local com filtros (usada no modo demonstração e como reserva). */
export function filtrarCatalogo(itens, { texto = '', tipo = '', filtros = {} } = {}) {
  const termos = texto.toLowerCase().split(/\s+/).filter(Boolean);
  return itens.filter((i) => {
    if (tipo && i.tipo !== tipo) return false;
    const alvo = `${i.tipo} ${i.fabricante} ${i.modelo} ${i.codigo_fabricante || ''} ${i.gtin || ''}`.toLowerCase();
    if (!termos.every((t) => alvo.includes(t))) return false;
    for (const [k, v] of Object.entries(filtros)) {
      if (v === '' || v === undefined || v === null) continue;
      const atual = (i.caracteristicas || {})[k];
      if (Array.isArray(atual) ? !atual.map(String).includes(String(v)) : String(atual ?? '').toLowerCase() !== String(v).toLowerCase()) return false;
    }
    return true;
  });
}

/** Remove duplicatas (mesmo tipo+fabricante+modelo), mantendo a primeira ocorrência. */
export function semDuplicatas(itens) {
  const vistos = new Set();
  return itens.filter((i) => {
    const k = `${i.tipo}|${i.fabricante}|${i.modelo}`.toLowerCase();
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

// Etapa 08 | Análise de compatibilidade EXPLICÁVEL.
// Três estados: compativel, incompativel, indeterminado.
// Nunca afirma compatibilidade sem dados: quando falta informação,
// o resultado é "indeterminado" e a lista `faltando` diz o quê.
// Unidades padronizadas: GB, W, mm, MT/s.

export const ESTADO = { OK: 'compativel', NAO: 'incompativel', INDET: 'indeterminado' };
export const ROTULO = { compativel: 'Compatível', incompativel: 'Incompatível', indeterminado: 'Não foi possível verificar' };

const c = (item) => (item && item.caracteristicas) || {};
const nomeDe = (item) => (item ? `${item.fabricante} ${item.modelo}` : '');
const falta = (item, campos) => campos.filter((k) => {
  const v = c(item)[k];
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
});

function resultado(verificacao, pergunta, estado, explicacao, comparados, faltando = []) {
  return { verificacao, pergunta, estado, rotulo: ROTULO[estado], explicacao, comparados, faltando };
}

export function cpuPlaca(cpu, placa) {
  const V = 'CPU × placa-mãe', P = 'O socket coincide? Chipset e BIOS suportam o modelo?';
  if (!cpu || !placa) return null;
  const f = [...falta(cpu, ['socket']).map((k) => `CPU: ${k}`), ...falta(placa, ['socket']).map((k) => `Placa-mãe: ${k}`)];
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Faltam dados de socket.', {}, f);
  const comp = { 'socket da CPU': c(cpu).socket, 'socket da placa': c(placa).socket };
  if (c(cpu).socket !== c(placa).socket) {
    return resultado(V, P, ESTADO.NAO, `Sockets diferentes: ${c(cpu).socket} e ${c(placa).socket}. A CPU não encaixa nesta placa.`, comp);
  }
  const lista = c(placa).cpus_suportadas;
  if (Array.isArray(lista) && lista.length) {
    const nome = nomeDe(cpu).toLowerCase();
    const modelo = String(cpu.modelo || '').toLowerCase();
    const suportada = lista.some((m) => {
      const x = String(m).toLowerCase();
      return nome.includes(x) || (modelo && x.includes(modelo));
    });
    comp['lista de CPUs do fabricante'] = suportada ? 'contém o modelo' : 'não contém o modelo';
    return suportada
      ? resultado(V, P, ESTADO.OK, 'Socket coincide e o modelo consta na lista de CPUs suportadas da placa.', comp)
      : resultado(V, P, ESTADO.NAO, 'Socket coincide, mas o modelo não consta na lista de CPUs suportadas da placa.', comp);
  }
  return resultado(V, P, ESTADO.INDET,
    `Socket coincide (${c(cpu).socket}), mas formato físico sozinho não prova suporte. Confirme na lista de CPUs suportadas do fabricante da placa e a versão mínima de BIOS.`,
    comp, ['Placa-mãe: cpus_suportadas (lista do fabricante)']);
}

export function memoriaPlaca(ram, placa, cpu) {
  const V = 'Memória × placa-mãe', P = 'Tecnologia, capacidade e quantidade de pentes são suportadas?';
  if (!ram || !placa) return null;
  const f = [...falta(ram, ['tecnologia', 'capacidade_gb']).map((k) => `RAM: ${k}`),
    ...falta(placa, ['memoria']).map((k) => `Placa-mãe: ${k}`)];
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Faltam dados de memória.', {}, f);
  const comp = { 'RAM': c(ram).tecnologia, 'placa aceita': c(placa).memoria, 'capacidade (GB)': c(ram).capacidade_gb };
  if (c(ram).tecnologia !== c(placa).memoria) {
    return resultado(V, P, ESTADO.NAO, `A placa usa ${c(placa).memoria} e a memória é ${c(ram).tecnologia}. Os encaixes são diferentes.`, comp);
  }
  if (cpu && Array.isArray(c(cpu).memoria_suportada) && !c(cpu).memoria_suportada.includes(c(ram).tecnologia)) {
    comp['CPU aceita'] = c(cpu).memoria_suportada.join(', ');
    return resultado(V, P, ESTADO.NAO, `A CPU não suporta ${c(ram).tecnologia}.`, comp);
  }
  const faltando = [];
  if (c(placa).memoria_max_gb === undefined) faltando.push('Placa-mãe: memoria_max_gb');
  else {
    comp['máximo da placa (GB)'] = c(placa).memoria_max_gb;
    if (c(ram).capacidade_gb > c(placa).memoria_max_gb) {
      return resultado(V, P, ESTADO.NAO, `Capacidade ${c(ram).capacidade_gb} GB acima do máximo da placa (${c(placa).memoria_max_gb} GB).`, comp);
    }
  }
  if (c(ram).modulos === undefined || c(placa).slots_memoria === undefined) faltando.push('quantidade de pentes ou de slots');
  else {
    comp['pentes / slots'] = `${c(ram).modulos} / ${c(placa).slots_memoria}`;
    if (c(ram).modulos > c(placa).slots_memoria) {
      return resultado(V, P, ESTADO.NAO, `São ${c(ram).modulos} pentes para ${c(placa).slots_memoria} slots.`, comp);
    }
  }
  if (faltando.length) return resultado(V, P, ESTADO.INDET, 'Tecnologia coincide, mas faltam dados para confirmar capacidade e slots.', comp, faltando);
  return resultado(V, P, ESTADO.OK, 'Tecnologia, capacidade e quantidade de pentes dentro do suportado.', comp);
}

export function gpuGabinete(gpu, gabinete) {
  const V = 'GPU × gabinete', P = 'O comprimento disponível é suficiente?';
  if (!gpu || !gabinete) return null;
  const f = [...falta(gpu, ['comprimento_mm']).map((k) => `GPU: ${k}`), ...falta(gabinete, ['gpu_max_mm']).map((k) => `Gabinete: ${k}`)];
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Faltam medidas.', {}, f);
  const comp = { 'GPU (mm)': c(gpu).comprimento_mm, 'gabinete aceita até (mm)': c(gabinete).gpu_max_mm };
  return c(gpu).comprimento_mm <= c(gabinete).gpu_max_mm
    ? resultado(V, P, ESTADO.OK, `A placa (${c(gpu).comprimento_mm} mm) cabe no gabinete (até ${c(gabinete).gpu_max_mm} mm). Confira também a espessura e cabos.`, comp)
    : resultado(V, P, ESTADO.NAO, `A placa (${c(gpu).comprimento_mm} mm) é maior que o espaço do gabinete (${c(gabinete).gpu_max_mm} mm).`, comp);
}

export function placaGabinete(placa, gabinete) {
  const V = 'Placa-mãe × gabinete', P = 'O formato da placa é aceito pelo gabinete?';
  if (!placa || !gabinete) return null;
  const f = [...falta(placa, ['formato']).map((k) => `Placa-mãe: ${k}`), ...falta(gabinete, ['formatos_placa']).map((k) => `Gabinete: ${k}`)];
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Faltam dados de formato.', {}, f);
  const comp = { 'placa': c(placa).formato, 'gabinete aceita': c(gabinete).formatos_placa.join(', ') };
  return c(gabinete).formatos_placa.includes(c(placa).formato)
    ? resultado(V, P, ESTADO.OK, `Gabinete aceita placa ${c(placa).formato}.`, comp)
    : resultado(V, P, ESTADO.NAO, `Gabinete não aceita placa ${c(placa).formato}.`, comp);
}

export function fonteConjunto(fonte, { cpu, gpu } = {}) {
  const V = 'Fonte × conjunto', P = 'Potência e conectores atendem à configuração?';
  if (!fonte) return null;
  const f = falta(fonte, ['potencia_w']).map((k) => `Fonte: ${k}`);
  if (cpu && c(cpu).tdp_w === undefined) f.push('CPU: tdp_w');
  if (gpu && c(gpu).consumo_w === undefined) f.push('GPU: consumo_w');
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Faltam dados de potência.', {}, f);
  // estimativa: CPU + GPU + 100 W para placa, memória, discos e ventoinhas
  const estimado = (cpu ? c(cpu).tdp_w : 0) + (gpu ? c(gpu).consumo_w : 0) + 100;
  const recomendado = gpu && c(gpu).fonte_recomendada_w ? c(gpu).fonte_recomendada_w : 0;
  const necessario = Math.max(estimado, recomendado);
  const comp = { 'consumo estimado (W)': estimado, 'fonte (W)': c(fonte).potencia_w };
  if (recomendado) comp['fonte recomendada pelo fabricante da GPU (W)'] = recomendado;
  if (c(fonte).potencia_w < necessario) {
    return resultado(V, P, ESTADO.NAO, `A fonte de ${c(fonte).potencia_w} W fica abaixo do necessário (${necessario} W).`, comp);
  }
  if (gpu && Array.isArray(c(gpu).conectores) && c(gpu).conectores.length) {
    if (!Array.isArray(c(fonte).conectores)) {
      return resultado(V, P, ESTADO.INDET, 'Potência suficiente, mas não há dados dos conectores da fonte.', comp, ['Fonte: conectores']);
    }
    const faltam = c(gpu).conectores.filter((x) => !c(fonte).conectores.includes(x));
    comp['conectores da GPU'] = c(gpu).conectores.join(', ');
    comp['conectores da fonte'] = c(fonte).conectores.join(', ');
    if (faltam.length) return resultado(V, P, ESTADO.NAO, `A fonte não tem o conector ${faltam.join(', ')} exigido pela GPU.`, comp);
  }
  return resultado(V, P, ESTADO.OK, `Fonte de ${c(fonte).potencia_w} W atende ao necessário (${necessario} W) com os conectores exigidos.`, comp);
}

export function armazenamentoPlaca(disco, placa) {
  const V = 'SSD × interface', P = 'Existe porta compatível e protocolo suportado?';
  if (!disco || !placa) return null;
  const f = falta(disco, ['interface']).map((k) => `Disco: ${k}`);
  if (f.length) return resultado(V, P, ESTADO.INDET, 'Falta a interface do disco.', {}, f);
  const iface = c(disco).interface;
  const campo = /nvme/i.test(iface) ? 'm2_nvme' : /sata/i.test(iface) ? 'sata' : null;
  if (!campo) return resultado(V, P, ESTADO.INDET, `Interface "${iface}" não reconhecida.`, { interface: iface }, ['Disco: interface padronizada (M.2 NVMe ou SATA)']);
  if (c(placa)[campo] === undefined) return resultado(V, P, ESTADO.INDET, 'Faltam as portas da placa.', { interface: iface }, [`Placa-mãe: ${campo}`]);
  const comp = { 'interface do disco': iface, [`portas ${campo === 'sata' ? 'SATA' : 'M.2 NVMe'} da placa`]: c(placa)[campo] };
  return c(placa)[campo] > 0
    ? resultado(V, P, ESTADO.OK, `A placa tem ${c(placa)[campo]} porta(s) para ${iface}.`, comp)
    : resultado(V, P, ESTADO.NAO, `A placa não tem porta para ${iface}.`, comp);
}

export function saidaVideo(cpu, gpu) {
  const V = 'Saída de vídeo', P = 'O computador terá imagem?';
  if (!cpu) return null;
  if (gpu) return resultado(V, P, ESTADO.OK, 'Há placa de vídeo dedicada.', { GPU: nomeDe(gpu) });
  if (c(cpu).video_integrado === undefined) return resultado(V, P, ESTADO.INDET, 'Não se sabe se a CPU tem vídeo integrado.', {}, ['CPU: video_integrado']);
  return c(cpu).video_integrado
    ? resultado(V, P, ESTADO.OK, 'Sem placa de vídeo, mas a CPU tem vídeo integrado.', { 'vídeo integrado': 'sim' })
    : resultado(V, P, ESTADO.NAO, 'Sem placa de vídeo e a CPU não tem vídeo integrado: não haverá imagem.', { 'vídeo integrado': 'não' });
}

/**
 * Executa todas as verificações aplicáveis.
 * @param {{cpu?, placa?, ram?, gpu?, disco?, fonte?, gabinete?}} m itens do catálogo
 */
export function verificarMontagem(m) {
  const lista = [
    cpuPlaca(m.cpu, m.placa),
    memoriaPlaca(m.ram, m.placa, m.cpu),
    saidaVideo(m.cpu, m.gpu),
    gpuGabinete(m.gpu, m.gabinete),
    placaGabinete(m.placa, m.gabinete),
    fonteConjunto(m.fonte, { cpu: m.cpu, gpu: m.gpu }),
    armazenamentoPlaca(m.disco, m.placa)
  ].filter(Boolean);
  const geral = lista.some((r) => r.estado === ESTADO.NAO) ? ESTADO.NAO
    : lista.some((r) => r.estado === ESTADO.INDET) || lista.length === 0 ? ESTADO.INDET : ESTADO.OK;
  return { geral, rotulo: ROTULO[geral], verificacoes: lista };
}

// Etapa 10 | Inventário local do Windows (fase 2: importar JSON gerado
// pelo script ferramentas/inventario-windows.ps1). Nada é coletado pelo
// navegador; o técnico revisa as diferenças antes de salvar.

const GB = 1024 ** 3;

function lista(x) {
  if (x === undefined || x === null) return [];
  return Array.isArray(x) ? x : [x];
}

/** Lê o JSON do script e devolve componentes no formato do TECHLAB. */
export function interpretarInventario(texto) {
  let dados;
  try {
    dados = typeof texto === 'string' ? JSON.parse(texto.replace(/^﻿/, '')) : texto;
  } catch {
    throw new Error('O arquivo não é um JSON válido. Use o arquivo gerado pelo script do TECHLAB.');
  }
  if (!dados || dados.origem !== 'techlab-inventario-windows') {
    throw new Error('Arquivo não reconhecido. Ele precisa ter sido gerado pelo script inventario-windows.ps1.');
  }
  const comps = [];
  for (const p of lista(dados.processador)) {
    if (p && p.Name) comps.push({ tipo: 'CPU', descricao: String(p.Name).trim(), especificacoes: { nucleos: p.NumberOfCores ?? undefined } });
  }
  for (const b of lista(dados.placa_mae)) {
    if (b && (b.Manufacturer || b.Product)) comps.push({ tipo: 'Placa-mãe', descricao: `${b.Manufacturer || ''} ${b.Product || ''}`.trim(), especificacoes: {} });
  }
  const mem = lista(dados.memoria).filter((m) => m && m.Capacity);
  if (mem.length) {
    const total = mem.reduce((s, m) => s + Number(m.Capacity), 0);
    const velocidades = [...new Set(mem.map((m) => m.Speed).filter(Boolean))];
    comps.push({
      tipo: 'RAM',
      descricao: `${Math.round(total / GB)} GB (${mem.length} pente${mem.length > 1 ? 's' : ''})`,
      especificacoes: { capacidade_gb: Math.round(total / GB), modulos: mem.length, frequencia_mts: velocidades.length === 1 ? Number(velocidades[0]) : undefined }
    });
  }
  for (const v of lista(dados.video)) {
    if (v && v.Name) comps.push({ tipo: 'GPU', descricao: String(v.Name).trim(), especificacoes: {} });
  }
  for (const d of lista(dados.discos)) {
    if (!d || !d.Model) continue;
    const gb = d.Size ? Math.round(Number(d.Size) / 1e9) : undefined;
    const ssd = /ssd|nvme/i.test(d.Model) || /ssd/i.test(d.MediaType || '');
    comps.push({ tipo: ssd ? 'SSD' : 'HD', descricao: `${String(d.Model).trim()}${gb ? ` (${gb} GB)` : ''}`, especificacoes: { capacidade_gb: gb } });
  }
  // remove campos indefinidos
  for (const c of comps) for (const k of Object.keys(c.especificacoes)) if (c.especificacoes[k] === undefined) delete c.especificacoes[k];
  return { computador: dados.computador_modelo || '', gerado_em: dados.gerado_em || '', componentes: comps };
}

/** Compara o cadastro atual com o inventário (Etapa 10, passo 06). */
export function compararComponentes(atuais, novos) {
  const chave = (c) => `${c.tipo}|${String(c.descricao).toLowerCase().replace(/\s+/g, ' ').trim()}`;
  const mapaAtual = new Map(atuais.map((c) => [chave(c), c]));
  const mapaNovo = new Map(novos.map((c) => [chave(c), c]));
  return {
    iguais: novos.filter((c) => mapaAtual.has(chave(c))),
    adicionar: novos.filter((c) => !mapaAtual.has(chave(c))),
    ausentes_no_inventario: atuais.filter((c) => !mapaNovo.has(chave(c)))
  };
}

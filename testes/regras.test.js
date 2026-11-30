// Testes automáticos das regras (Etapa 15, passo 05). Rodar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarMontagem, cpuPlaca, memoriaPlaca, fonteConjunto, gpuGabinete, armazenamentoPlaca, saidaVideo, placaGabinete } from '../js/regras/compatibilidade.js';
import { validarTransicao, proximosEstados, TRANSICOES, ESTADOS } from '../js/regras/estados-os.js';
import { normalizarItem, validarItem, filtrarCatalogo, semDuplicatas, converterCampo } from '../js/regras/catalogo.js';
import { CATALOGO_DEMO } from '../js/regras/catalogo-demo.js';
import { interpretarInventario, compararComponentes } from '../js/regras/inventario.js';
import { roteiroLocal, validarResposta, dadosMinimos, SINTOMAS } from '../js/regras/diagnostico.js';
import { montarRelatorio, relatorioEmTexto } from '../js/regras/relatorio.js';
import { validarArquivo, exigir } from '../js/regras/utilidades.js';

const item = (modelo) => CATALOGO_DEMO.find((i) => i.modelo === modelo);

// ---------- Etapa 08: compatibilidade (pares conhecidos) ----------
test('CPU AM4 em placa AM5: incompatível', () => {
  assert.equal(cpuPlaca(item('Ryzen 5 5600'), item('B650 Demo ATX')).estado, 'incompativel');
});
test('CPU e placa com mesmo socket, sem lista do fabricante: indeterminado', () => {
  const r = cpuPlaca(item('Ryzen 5 5600'), item('B550M Demo'));
  assert.equal(r.estado, 'indeterminado');
  assert.ok(r.faltando.length > 0, 'deve dizer o que falta');
});
test('CPU na lista de suportadas da placa: compatível', () => {
  const placa = { ...item('B550M Demo'), caracteristicas: { ...item('B550M Demo').caracteristicas, cpus_suportadas: ['Ryzen 5 5600'] } };
  assert.equal(cpuPlaca(item('Ryzen 5 5600'), placa).estado, 'compativel');
});
test('CPU sem dados de socket: indeterminado', () => {
  assert.equal(cpuPlaca({ fabricante: 'X', modelo: 'Y', caracteristicas: {} }, item('B550M Demo')).estado, 'indeterminado');
});
test('DDR5 em placa DDR4: incompatível', () => {
  assert.equal(memoriaPlaca(item('Fury Beast 16 GB DDR5'), item('B550M Demo')).estado, 'incompativel');
});
test('DDR4 2 pentes em placa DDR4 4 slots: compatível', () => {
  assert.equal(memoriaPlaca(item('Kit 16 GB DDR4 3200 (2 x 8)'), item('B550M Demo')).estado, 'compativel');
});
test('Memória acima do máximo da placa: incompatível', () => {
  const ram = { fabricante: 'X', modelo: '64', caracteristicas: { tecnologia: 'DDR3', capacidade_gb: 32, modulos: 2 } };
  assert.equal(memoriaPlaca(ram, item('H61M Demo')).estado, 'incompativel');
});
test('GPU maior que o gabinete: incompatível; menor: compatível', () => {
  assert.equal(gpuGabinete(item('Radeon RX 7600 8 GB'), item('Gabinete Micro-ATX Demo')).estado, 'incompativel');
  assert.equal(gpuGabinete(item('GeForce RTX 4060 8 GB'), item('Gabinete Micro-ATX Demo')).estado, 'compativel');
});
test('Placa ATX em gabinete Micro-ATX: incompatível', () => {
  assert.equal(placaGabinete(item('B650 Demo ATX'), item('Gabinete Micro-ATX Demo')).estado, 'incompativel');
});
test('Fonte abaixo do recomendado pela GPU: incompatível', () => {
  const r = fonteConjunto(item('Fonte 400 W Demo'), { cpu: item('Ryzen 5 5600'), gpu: item('GeForce RTX 4060 8 GB') });
  assert.equal(r.estado, 'incompativel');
  assert.match(r.explicacao, /550/);
});
test('Fonte 550 W com RTX 4060 e Ryzen 5 5600: compatível', () => {
  assert.equal(fonteConjunto(item('Fonte 550 W 80 Plus Bronze Demo'), { cpu: item('Ryzen 5 5600'), gpu: item('GeForce RTX 4060 8 GB') }).estado, 'compativel');
});
test('Fonte sem dados de potência: indeterminado', () => {
  assert.equal(fonteConjunto({ fabricante: 'X', modelo: 'Y', caracteristicas: {} }, {}).estado, 'indeterminado');
});
test('SSD NVMe em placa sem M.2: incompatível; SATA: compatível', () => {
  assert.equal(armazenamentoPlaca(item('SSD NVMe 1 TB Demo'), item('H61M Demo')).estado, 'incompativel');
  assert.equal(armazenamentoPlaca(item('SSD SATA 240 GB Demo'), item('H61M Demo')).estado, 'compativel');
});
test('Sem GPU e CPU sem vídeo integrado: incompatível', () => {
  assert.equal(saidaVideo(item('Ryzen 5 5600'), null).estado, 'incompativel');
  assert.equal(saidaVideo(item('Ryzen 5 5600G'), null).estado, 'compativel');
});
test('Montagem completa: cada conclusão cita os dados comparados', () => {
  const r = verificarMontagem({ cpu: item('Ryzen 5 5600'), placa: item('B550M Demo'), ram: item('Kit 16 GB DDR4 3200 (2 x 8)'),
    gpu: item('GeForce RTX 4060 8 GB'), fonte: item('Fonte 550 W 80 Plus Bronze Demo'), gabinete: item('Gabinete Micro-ATX Demo'), disco: item('SSD NVMe 1 TB Demo') });
  assert.equal(r.verificacoes.length, 7);
  assert.equal(r.geral, 'indeterminado', 'sem lista de CPUs suportadas não pode afirmar compatibilidade');
  for (const v of r.verificacoes) assert.ok(v.explicacao && v.regra !== '' && v.comparados);
});
test('Montagem vazia: indeterminado', () => {
  assert.equal(verificarMontagem({}).geral, 'indeterminado');
});

// ---------- Etapa 06: estados da OS ----------
const osBase = { estado: 'Em teste', orcamento_status: 'Não necessário', tecnico_id: 'u1', validacao_final: { testes_realizados: 'Rodou 30 min', resultado: 'Funcionando' } };
test('Transição inexistente é recusada', () => {
  assert.equal(validarTransicao({ ...osBase, estado: 'Recebido' }, 'Concluído', '', 1).ok, false);
});
test('Cancelamento exige motivo', () => {
  assert.equal(validarTransicao({ ...osBase, estado: 'Recebido' }, 'Cancelado', 'curto', 0).ok, false);
  assert.equal(validarTransicao({ ...osBase, estado: 'Recebido' }, 'Cancelado', 'Cliente desistiu do serviço', 0).ok, true);
});
test('Reparo exige orçamento aprovado ou não necessário', () => {
  assert.equal(validarTransicao({ ...osBase, estado: 'Em diagnóstico', orcamento_status: 'Pendente' }, 'Em reparo', '', 0).ok, false);
  assert.equal(validarTransicao({ ...osBase, estado: 'Em diagnóstico', orcamento_status: 'Aprovado' }, 'Em reparo', '', 0).ok, true);
});
test('Concluir exige teste, validação e técnico', () => {
  assert.equal(validarTransicao(osBase, 'Concluído', '', 0).ok, false);
  assert.equal(validarTransicao({ ...osBase, tecnico_id: null }, 'Concluído', '', 1).ok, false);
  assert.equal(validarTransicao({ ...osBase, validacao_final: {} }, 'Concluído', '', 1).ok, false);
  assert.equal(validarTransicao(osBase, 'Concluído', '', 1).ok, true);
});
test('Todos os estados têm saída, exceto nenhum (reabertura existe)', () => {
  for (const e of ESTADOS) assert.ok(proximosEstados(e.nome).length > 0, e.nome);
  assert.equal(TRANSICOES.length, 19);
});

// ---------- Etapa 07: catálogo (30 buscas) ----------
const comuns = ['Ryzen 5 5600', 'RTX 4060', 'i5-12400', 'B550', 'DDR4', 'DDR5', 'RX 7600', '550 W', 'NVMe', 'Kingston'];
const antigos = ['i5-3470', 'DDR3', 'GTX 750', 'H61', 'Phenom', 'HD 500', 'Core 2 Duo', 'i3-2100', 'SSD SATA', '400 W'];
const inexistentes = ['Pentium 4 HT 3.0', 'RTX 9090', 'DDR7', 'Z990', 'Voodoo', 'Athlon XP', 'ZZZ', 'Socket 478', 'SSD 16 TB', 'Fonte 2000 W'];
for (const q of comuns) test(`Busca comum encontra: ${q}`, () => assert.ok(filtrarCatalogo(CATALOGO_DEMO, { texto: q }).length > 0));
for (const q of antigos) test(`Busca de peça antiga encontra: ${q}`, () => assert.ok(filtrarCatalogo(CATALOGO_DEMO, { texto: q }).length > 0));
for (const q of inexistentes) test(`Busca inexistente volta vazia: ${q}`, () => assert.equal(filtrarCatalogo(CATALOGO_DEMO, { texto: q }).length, 0));
test('Filtro por tipo e característica', () => {
  const r = filtrarCatalogo(CATALOGO_DEMO, { tipo: 'CPU', filtros: { socket: 'AM4' } });
  assert.equal(r.length, 2);
  assert.ok(filtrarCatalogo(CATALOGO_DEMO, { tipo: 'CPU', filtros: { memoria_suportada: 'DDR5' } }).every((i) => i.caracteristicas.memoria_suportada.includes('DDR5')));
});
test('Catálogo de demonstração sem duplicatas e todo marcado como fictício', () => {
  assert.equal(semDuplicatas(CATALOGO_DEMO).length, CATALOGO_DEMO.length);
  assert.ok(CATALOGO_DEMO.every((i) => i.fonte_ficticia && i.fonte === 'demonstracao'));
});
test('Normalização converte unidades e descarta campos desconhecidos', () => {
  const n = normalizarItem({ tipo: 'ram', fabricante: ' Kingston ', modelo: 'Fury', caracteristicas: { capacidade_gb: '16', tecnologia: 'DDR5', cor: 'preta' } }, 'cadastro_local');
  assert.equal(n.tipo, 'RAM');
  assert.equal(n.fabricante, 'Kingston');
  assert.deepEqual(n.caracteristicas, { capacidade_gb: 16, tecnologia: 'DDR5' });
  assert.deepEqual(validarItem(n), {});
  assert.ok(validarItem(normalizarItem({ tipo: 'x' })).tipo);
  assert.equal(converterCampo('numero', '1,5'), 1.5);
  assert.deepEqual(converterCampo('lista', 'DDR4, DDR5'), ['DDR4', 'DDR5']);
});

// ---------- Etapa 10: inventário ----------
const inv = {
  origem: 'techlab-inventario-windows', gerado_em: '2026-11-29T10:00:00', computador_modelo: 'OptiPlex 3070',
  processador: { Name: 'Intel(R) Core(TM) i5-9500 CPU @ 3.00GHz', NumberOfCores: 6 },
  placa_mae: { Manufacturer: 'Dell Inc.', Product: '0X7C8D' },
  memoria: [{ Capacity: 8589934592, Speed: 2666, Manufacturer: 'SK Hynix' }, { Capacity: 8589934592, Speed: 2666 }],
  video: { Name: 'Intel(R) UHD Graphics 630' },
  discos: [{ Model: 'KINGSTON SA400S37480G', Size: 480103981056, MediaType: 'Fixed hard disk media' }]
};
test('Inventário do Windows vira componentes', () => {
  const r = interpretarInventario(JSON.stringify(inv));
  assert.equal(r.componentes.length, 5);
  const ram = r.componentes.find((c) => c.tipo === 'RAM');
  assert.equal(ram.especificacoes.capacidade_gb, 16);
  assert.equal(ram.especificacoes.modulos, 2);
});
test('Inventário com BOM do PowerShell é aceito', () => {
  assert.equal(interpretarInventario('﻿' + JSON.stringify(inv)).componentes.length, 5);
});
test('Arquivo estranho é recusado', () => {
  assert.throws(() => interpretarInventario('{"a":1}'), /não reconhecido/);
  assert.throws(() => interpretarInventario('não é json'), /JSON/);
});
test('Diferenças entre cadastro e inventário', () => {
  const novos = interpretarInventario(inv).componentes;
  const atuais = [{ tipo: 'RAM', descricao: '16 GB (2 pentes)' }, { tipo: 'HD', descricao: 'HD antigo 1 TB' }];
  const d = compararComponentes(atuais, novos);
  assert.equal(d.iguais.length, 1);
  assert.equal(d.adicionar.length, 4);
  assert.equal(d.ausentes_no_inventario.length, 1);
});

// ---------- Etapa 09: diagnóstico ----------
test('Roteiro local tem formato completo e exige validação', () => {
  for (const s of SINTOMAS) {
    const r = validarResposta(roteiroLocal(s));
    assert.equal(r.requer_validacao_tecnico, true);
    assert.ok(r.hipoteses.length && r.proximo_teste && r.risco);
  }
});
test('Resposta da IA sem hipóteses é rejeitada', () => {
  assert.throws(() => validarResposta({ proximo_teste: 'x' }));
  assert.throws(() => validarResposta(null));
});
test('IA não consegue desligar a validação humana', () => {
  assert.equal(validarResposta({ hipoteses: [{ causa: 'x' }], proximo_teste: 'y', requer_validacao_tecnico: false }).requer_validacao_tecnico, true);
});
test('Dados enviados à IA não incluem cliente, patrimônio ou série', () => {
  const pacote = JSON.stringify(dadosMinimos(
    { defeito_relatado: 'Não liga', solicitante: 'Maria Silva' },
    { categoria: 'Desktop', fabricante: 'HP', modelo: 'X', patrimonio: 'PAT-9', numero_serie: 'SN123', responsavel: 'Maria Silva' },
    [], 'Não liga', {}));
  assert.ok(!pacote.includes('Maria'));
  assert.ok(!pacote.includes('PAT-9'));
  assert.ok(!pacote.includes('SN123'));
});

// ---------- Etapa 12: relatório ----------
test('Relatório não inventa dados ausentes', () => {
  const r = montarRelatorio({ os: { numero: 'OS-1', estado: 'Recebido', orcamento_status: 'Não necessário', defeito_relatado: 'Não liga' }, etapas: [] });
  const txt = relatorioEmTexto(r);
  assert.equal(r.secoes.length, 6);
  assert.match(txt, /Não registrado/);
  assert.match(txt, /Nenhum teste registrado/);
});

// ---------- Etapa 13: arquivos e campos ----------
test('Upload: tipo e tamanho validados', () => {
  assert.equal(validarArquivo({ type: 'image/png', size: 1000 }), '');
  assert.match(validarArquivo({ type: 'application/x-msdownload', size: 1000 }), /não permitido/);
  assert.match(validarArquivo({ type: 'image/png', size: 6 * 1024 * 1024 }), /5 MB/);
});
test('Campos obrigatórios', () => {
  assert.deepEqual(exigir({ a: 'ok' }, { a: ['A'] }), {});
  assert.ok(exigir({ a: '' }, { a: ['A'] }).a);
});

// ---------- fuso horário ----------
import { hojeISO } from '../js/regras/utilidades.js';
test('Data de hoje usa o fuso local, não UTC (22h no Brasil não vira amanhã)', () => {
  const d = new Date(2026, 10, 29, 22, 30); // 29/11/2026 22:30 no fuso local
  assert.equal(hojeISO(d), '2026-11-29');
});

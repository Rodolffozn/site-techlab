// Funções pequenas usadas em várias telas.

/** Data de hoje no fuso do navegador, no formato AAAA-MM-DD (toISOString usaria UTC e erraria à noite). */
export function hojeISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function formatarData(v, comHora = false) {
  if (!v) return '—';
  const d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00`) : new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  const opc = { day: '2-digit', month: '2-digit', year: 'numeric' };
  if (comHora) Object.assign(opc, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleString('pt-BR', opc);
}

export function formatarMoeda(v) {
  if (v === null || v === undefined || v === '') return '—';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatarNumero(v) {
  if (v === null || v === undefined || v === '') return '—';
  return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

/** Chave única para evitar lançamento duplicado (Etapa 11). */
export function novaChave(prefixo = 'mov') {
  const c = globalThis.crypto;
  if (c && c.randomUUID) return `${prefixo}-${c.randomUUID()}`;
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function uuid() {
  const c = globalThis.crypto;
  if (c && c.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const PAPEIS = {
  admin: 'Administrador', professor: 'Professor / gestor', tecnico: 'Técnico / aluno', consulta: 'Consulta'
};

// Arquivos aceitos (Etapa 13, passo 05)
export const ANEXO_TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const ANEXO_MAX = 5 * 1024 * 1024;
export function validarArquivo(arquivo) {
  if (!arquivo) return 'Escolha um arquivo.';
  if (!ANEXO_TIPOS.includes(arquivo.type)) return 'Tipo não permitido. Use JPG, PNG, WEBP ou PDF.';
  if (arquivo.size > ANEXO_MAX) return 'Arquivo maior que 5 MB.';
  if (arquivo.size === 0) return 'Arquivo vazio.';
  return '';
}
export function extensao(mime) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[mime] || 'bin';
}

/** Valida campos obrigatórios. regras: {campo: [rotulo, minimo]} */
export function exigir(dados, regras) {
  const erros = {};
  for (const [campo, [rotulo, minimo = 1]] of Object.entries(regras)) {
    if (String(dados[campo] ?? '').trim().length < minimo) {
      erros[campo] = minimo > 1 ? `${rotulo}: mínimo de ${minimo} caracteres.` : `${rotulo} é obrigatório.`;
    }
  }
  return erros;
}

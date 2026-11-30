// Etapa 05, passo 04 | Etiqueta QR: aponta só para /equipamentos/{id}.
// Nenhum dado pessoal vai no QR; quem abre precisa entrar no sistema
// e o banco confere a permissão antes de mostrar a ficha.
import { QRCode, QRErrorCorrectLevel } from './vendor/qrcode.js';

const SVG = 'http://www.w3.org/2000/svg';

export function qrSvg(texto, rotulo) {
  const q = new QRCode(-1, QRErrorCorrectLevel.M);
  q.addData(texto);
  q.make();
  const n = q.getModuleCount();
  const margem = 4;
  const total = n + margem * 2;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', rotulo || `Código QR para ${texto}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const fundo = document.createElementNS(SVG, 'rect');
  fundo.setAttribute('width', total); fundo.setAttribute('height', total); fundo.setAttribute('fill', '#fff');
  svg.appendChild(fundo);
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margem} ${r + margem}h1v1h-1z`;
  const caminho = document.createElementNS(SVG, 'path');
  caminho.setAttribute('d', d); caminho.setAttribute('fill', '#000');
  svg.appendChild(caminho);
  return svg;
}

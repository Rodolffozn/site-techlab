// Etapa 07 | Adaptador de DEMONSTRAÇÃO (Prompt 5 do guia).
// Itens FICTÍCIOS para treinar a busca sem depender de API externa.
// Valores aproximados: sempre confirmar no site do fabricante.

const d = (tipo, fabricante, modelo, caracteristicas) => ({
  tipo, fabricante, modelo, caracteristicas, fonte: 'demonstracao', fonte_ficticia: true, atualizado_em: '2026-11-29'
});

export const CATALOGO_DEMO = [
  // atuais
  d('CPU', 'AMD', 'Ryzen 5 5600', { socket: 'AM4', memoria_suportada: ['DDR4'], tdp_w: 65, video_integrado: false, nucleos: 6 }),
  d('CPU', 'AMD', 'Ryzen 5 5600G', { socket: 'AM4', memoria_suportada: ['DDR4'], tdp_w: 65, video_integrado: true, nucleos: 6 }),
  d('CPU', 'AMD', 'Ryzen 5 7600', { socket: 'AM5', memoria_suportada: ['DDR5'], tdp_w: 65, video_integrado: true, nucleos: 6 }),
  d('CPU', 'Intel', 'Core i5-12400', { socket: 'LGA1700', memoria_suportada: ['DDR4', 'DDR5'], tdp_w: 65, video_integrado: true, nucleos: 6 }),
  d('CPU', 'Intel', 'Core i5-12400F', { socket: 'LGA1700', memoria_suportada: ['DDR4', 'DDR5'], tdp_w: 65, video_integrado: false, nucleos: 6 }),
  d('Placa-mãe', 'Demonstração', 'B550M Demo', { socket: 'AM4', chipset: 'B550', memoria: 'DDR4', slots_memoria: 4, memoria_max_gb: 128, formato: 'Micro-ATX', m2_nvme: 1, sata: 4 }),
  d('Placa-mãe', 'Demonstração', 'B650 Demo ATX', { socket: 'AM5', chipset: 'B650', memoria: 'DDR5', slots_memoria: 4, memoria_max_gb: 192, formato: 'ATX', m2_nvme: 2, sata: 4 }),
  d('Placa-mãe', 'Demonstração', 'B760M Demo DDR4', { socket: 'LGA1700', chipset: 'B760', memoria: 'DDR4', slots_memoria: 2, memoria_max_gb: 64, formato: 'Micro-ATX', m2_nvme: 1, sata: 4 }),
  d('RAM', 'Kingston', 'Fury Beast 16 GB DDR5', { tecnologia: 'DDR5', capacidade_gb: 16, modulos: 1, frequencia_mts: 5600 }),
  d('RAM', 'Demonstração', 'Kit 16 GB DDR4 3200 (2 x 8)', { tecnologia: 'DDR4', capacidade_gb: 16, modulos: 2, frequencia_mts: 3200 }),
  d('GPU', 'NVIDIA', 'GeForce RTX 4060 8 GB', { consumo_w: 115, fonte_recomendada_w: 550, comprimento_mm: 240, slots: 2, conectores: ['8 pinos'] }),
  d('GPU', 'AMD', 'Radeon RX 7600 8 GB', { consumo_w: 165, fonte_recomendada_w: 550, comprimento_mm: 267, slots: 2, conectores: ['8 pinos'] }),
  d('SSD', 'Demonstração', 'SSD NVMe 1 TB Demo', { interface: 'M.2 NVMe', capacidade_gb: 1000 }),
  d('Fonte', 'Demonstração', 'Fonte 550 W 80 Plus Bronze Demo', { potencia_w: 550, conectores: ['8 pinos'], formato: 'ATX' }),
  d('Gabinete', 'Demonstração', 'Gabinete Micro-ATX Demo', { formatos_placa: ['Micro-ATX', 'Mini-ITX'], gpu_max_mm: 250, slots_expansao: 4 }),
  // antigos (comuns em manutenção)
  d('CPU', 'Intel', 'Core i5-3470', { socket: 'LGA1155', memoria_suportada: ['DDR3'], tdp_w: 77, video_integrado: true, nucleos: 4 }),
  d('CPU', 'Intel', 'Core i3-2100', { socket: 'LGA1155', memoria_suportada: ['DDR3'], tdp_w: 65, video_integrado: true, nucleos: 2 }),
  d('CPU', 'Intel', 'Core 2 Duo E7500', { socket: 'LGA775', tdp_w: 65, video_integrado: false, nucleos: 2 }),
  d('CPU', 'AMD', 'Phenom II X4 965', { socket: 'AM3', memoria_suportada: ['DDR3'], tdp_w: 125, video_integrado: false, nucleos: 4 }),
  d('Placa-mãe', 'Demonstração', 'H61M Demo', { socket: 'LGA1155', chipset: 'H61', memoria: 'DDR3', slots_memoria: 2, memoria_max_gb: 16, formato: 'Micro-ATX', m2_nvme: 0, sata: 4 }),
  d('RAM', 'Demonstração', 'Pente 4 GB DDR3 1333', { tecnologia: 'DDR3', capacidade_gb: 4, modulos: 1, frequencia_mts: 1333 }),
  d('GPU', 'NVIDIA', 'GeForce GTX 750 Ti 2 GB', { consumo_w: 60, fonte_recomendada_w: 300, comprimento_mm: 150, slots: 2, conectores: [] }),
  d('HD', 'Demonstração', 'HD 500 GB 7200 RPM Demo', { interface: 'SATA', capacidade_gb: 500, rpm: 7200 }),
  d('SSD', 'Demonstração', 'SSD SATA 240 GB Demo', { interface: 'SATA', capacidade_gb: 240 }),
  d('Fonte', 'Demonstração', 'Fonte 400 W Demo', { potencia_w: 400, conectores: ['6 pinos'], formato: 'ATX' })
];

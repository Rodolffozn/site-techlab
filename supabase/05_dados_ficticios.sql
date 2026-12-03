-- =====================================================================
-- TECHLAB IA | 05_dados_ficticios.sql  (OPCIONAL - só no banco de TESTE)
-- Dados de demonstração. Nada aqui é de cliente real (Etapa 15, passo 01).
-- Itens de catálogo marcados com fonte_ficticia = true têm valores de
-- exemplo: confirme no site do fabricante antes de usar em atendimento.
-- =====================================================================

insert into public.catalogo_componentes (tipo, fabricante, modelo, codigo_fabricante, caracteristicas, fonte, fonte_ficticia) values
 ('CPU','AMD','Ryzen 5 5600',null,'{"socket":"AM4","memoria_suportada":["DDR4"],"tdp_w":65,"video_integrado":false,"nucleos":6}','exemplo_didatico',true),
 ('CPU','AMD','Ryzen 5 5600G',null,'{"socket":"AM4","memoria_suportada":["DDR4"],"tdp_w":65,"video_integrado":true,"nucleos":6}','exemplo_didatico',true),
 ('CPU','AMD','Ryzen 5 7600',null,'{"socket":"AM5","memoria_suportada":["DDR5"],"tdp_w":65,"video_integrado":true,"nucleos":6}','exemplo_didatico',true),
 ('CPU','Intel','Core i5-12400F',null,'{"socket":"LGA1700","memoria_suportada":["DDR4","DDR5"],"tdp_w":65,"video_integrado":false,"nucleos":6}','exemplo_didatico',true),
 ('CPU','Intel','Core i5-12400',null,'{"socket":"LGA1700","memoria_suportada":["DDR4","DDR5"],"tdp_w":65,"video_integrado":true,"nucleos":6}','exemplo_didatico',true),
 ('Placa-mãe','Genérica','B550M (exemplo)',null,'{"socket":"AM4","chipset":"B550","memoria":"DDR4","slots_memoria":4,"memoria_max_gb":128,"formato":"Micro-ATX","m2_nvme":1,"sata":4,"bios_minima":{"Ryzen 5 5600":"conferir no fabricante"}}','exemplo_didatico',true),
 ('Placa-mãe','Genérica','B650 ATX (exemplo)',null,'{"socket":"AM5","chipset":"B650","memoria":"DDR5","slots_memoria":4,"memoria_max_gb":192,"formato":"ATX","m2_nvme":2,"sata":4}','exemplo_didatico',true),
 ('Placa-mãe','Genérica','B760M DDR4 (exemplo)',null,'{"socket":"LGA1700","chipset":"B760","memoria":"DDR4","slots_memoria":2,"memoria_max_gb":64,"formato":"Micro-ATX","m2_nvme":1,"sata":4}','exemplo_didatico',true),
 ('Placa-mãe','Genérica','B760 DDR5 (exemplo)',null,'{"socket":"LGA1700","chipset":"B760","memoria":"DDR5","slots_memoria":4,"memoria_max_gb":192,"formato":"ATX","m2_nvme":2,"sata":4}','exemplo_didatico',true),
 ('RAM','Genérica','16 GB DDR4 3200 (2 x 8)',null,'{"tecnologia":"DDR4","capacidade_gb":16,"modulos":2,"frequencia_mts":3200}','exemplo_didatico',true),
 ('RAM','Genérica','32 GB DDR4 3200 (2 x 16)',null,'{"tecnologia":"DDR4","capacidade_gb":32,"modulos":2,"frequencia_mts":3200}','exemplo_didatico',true),
 ('RAM','Kingston','Fury Beast 16 GB DDR5',null,'{"tecnologia":"DDR5","capacidade_gb":16,"modulos":1,"frequencia_mts":5600}','exemplo_didatico',true),
 ('RAM','Genérica','32 GB DDR5 6000 (2 x 16)',null,'{"tecnologia":"DDR5","capacidade_gb":32,"modulos":2,"frequencia_mts":6000}','exemplo_didatico',true),
 ('GPU','NVIDIA','GeForce RTX 3050 8 GB',null,'{"consumo_w":130,"fonte_recomendada_w":550,"comprimento_mm":242,"slots":2,"conectores":["8 pinos"]}','exemplo_didatico',true),
 ('GPU','NVIDIA','GeForce RTX 4060 8 GB',null,'{"consumo_w":115,"fonte_recomendada_w":550,"comprimento_mm":240,"slots":2,"conectores":["8 pinos"]}','exemplo_didatico',true),
 ('GPU','AMD','Radeon RX 7600 8 GB',null,'{"consumo_w":165,"fonte_recomendada_w":550,"comprimento_mm":267,"slots":2,"conectores":["8 pinos"]}','exemplo_didatico',true),
 ('GPU','NVIDIA','GeForce RTX 4070 12 GB',null,'{"consumo_w":200,"fonte_recomendada_w":650,"comprimento_mm":300,"slots":2.5,"conectores":["16 pinos"]}','exemplo_didatico',true),
 ('SSD','Genérica','SSD NVMe 1 TB (exemplo)',null,'{"interface":"M.2 NVMe","capacidade_gb":1000}','exemplo_didatico',true),
 ('SSD','Genérica','SSD SATA 480 GB (exemplo)',null,'{"interface":"SATA","capacidade_gb":480}','exemplo_didatico',true),
 ('Fonte','Genérica','550 W 80 Plus Bronze (exemplo)',null,'{"potencia_w":550,"conectores":["8 pinos"],"formato":"ATX"}','exemplo_didatico',true),
 ('Fonte','Genérica','650 W 80 Plus Bronze (exemplo)',null,'{"potencia_w":650,"conectores":["8 pinos","16 pinos"],"formato":"ATX"}','exemplo_didatico',true),
 ('Gabinete','Genérica','Micro-ATX compacto (exemplo)',null,'{"formatos_placa":["Micro-ATX","Mini-ITX"],"gpu_max_mm":250,"slots_expansao":4}','exemplo_didatico',true),
 ('Gabinete','Genérica','ATX 3 ventoinhas (exemplo)',null,'{"formatos_placa":["ATX","Micro-ATX","Mini-ITX"],"gpu_max_mm":330,"slots_expansao":7}','exemplo_didatico',true)
on conflict (tipo, fabricante, modelo) do nothing;

insert into public.clientes (codigo, nome, setor, contato) values
 ('CL-DEMO-1','Maria Exemplo','Secretaria','ramal 100 (fictício)'),
 ('CL-DEMO-2','João Teste','Laboratório 2','ramal 200 (fictício)'),
 ('CL-DEMO-3','Ana Modelo','Biblioteca','ramal 300 (fictício)')
on conflict (codigo) do nothing;

insert into public.equipamentos (codigo, categoria, fabricante, modelo, patrimonio, numero_serie, localizacao, responsavel, cliente_id, observacoes)
select v.codigo, v.cat, v.fab, v.mod, v.pat, v.serie, v.loc, v.resp, c.id, v.obs
from (values
 ('PC-DEMO-1','Notebook','Dell','Inspiron 15 3511','PAT-0001','SN-FICTICIO-0001','Secretaria','Maria Exemplo','CL-DEMO-1','Pequenos arranhões na tampa. Teclado completo.'),
 ('PC-DEMO-2','Desktop','HP','ProDesk 400 G6','PAT-0002',null,'Laboratório 2','João Teste','CL-DEMO-2','Gabinete com poeira nas entradas de ar.'),
 ('PC-DEMO-3','Notebook','Lenovo','IdeaPad 3 15ALC6','PAT-0003','SN-FICTICIO-0003','Biblioteca','Ana Modelo','CL-DEMO-3','Dobradiça esquerda um pouco frouxa.')
) as v(codigo,cat,fab,mod,pat,serie,loc,resp,cli,obs)
join public.clientes c on c.codigo = v.cli
on conflict (codigo) do nothing;

insert into public.componentes_instalados (equipamento_id, tipo, descricao, especificacoes)
select e.id, v.tipo, v.descr, v.esp::jsonb
from (values
 ('PC-DEMO-1','CPU','Intel Core i5-1135G7','{}'),
 ('PC-DEMO-1','RAM','8 GB','{"capacidade_gb":8}'),
 ('PC-DEMO-1','SSD','SSD 256 GB','{"capacidade_gb":256}'),
 ('PC-DEMO-2','CPU','Intel Core i5-10500','{}'),
 ('PC-DEMO-2','RAM','16 GB','{"capacidade_gb":16}'),
 ('PC-DEMO-2','HD','HD 1 TB','{"capacidade_gb":1000}'),
 ('PC-DEMO-3','CPU','AMD Ryzen 5 5500U','{}'),
 ('PC-DEMO-3','RAM','8 GB','{"capacidade_gb":8}'),
 ('PC-DEMO-3','SSD','SSD 512 GB','{"capacidade_gb":512}')
) as v(eq,tipo,descr,esp)
join public.equipamentos e on e.codigo = v.eq
where not exists (select 1 from public.componentes_instalados ci where ci.equipamento_id = e.id);

insert into public.ordens_servico (equipamento_id, cliente_id, solicitante, defeito_relatado, prioridade, checklist_recebimento)
select e.id, e.cliente_id, e.responsavel, v.defeito, v.prio, v.chk::jsonb
from (values
 ('PC-DEMO-1','O Windows está muito lento e os programas demoram para abrir.','Média','{"estado_fisico":"Arranhões na tampa","acessorios":"Carregador","tem_senha":true,"observacoes":"Dados fictícios"}'),
 ('PC-DEMO-2','Ao ligar, o gabinete acende as luzes e as ventoinhas giram, mas o monitor fica sem imagem.','Alta','{"estado_fisico":"Poeira nas entradas","acessorios":"Cabo de energia","tem_senha":false,"observacoes":"Dados fictícios"}')
) as v(eq,defeito,prio,chk)
join public.equipamentos e on e.codigo = v.eq
where not exists (select 1 from public.ordens_servico o where o.equipamento_id = e.id);

insert into public.materiais (codigo, descricao, categoria, fabricante, unidade, estoque_minimo, local)
values ('MAT-DEMO-1','SSD SATA 480 GB','SSD','Genérica','un',2,'Armário A'),
       ('MAT-DEMO-2','Pasta térmica 4 g','Consumível','Genérica','un',3,'Armário A'),
       ('MAT-DEMO-3','Pente DDR4 8 GB 3200','RAM','Genérica','un',2,'Armário B')
on conflict (codigo) do nothing;

-- saldo inicial registrado como movimento de entrada (rastreável)
do $$
declare m record;
begin
  perform set_config('techlab.via_funcao', 'on', true);
  for m in select * from public.materiais where codigo like 'MAT-DEMO-%'
           and not exists (select 1 from public.movimentos_estoque x where x.material_id = materiais.id)
  loop
    update public.materiais set quantidade = 4 where id = m.id;
    insert into public.movimentos_estoque (material_id, tipo, quantidade, saldo_apos, documento, chave_idempotencia)
    values (m.id, 'entrada', 4, 4, 'Carga inicial fictícia', 'carga-inicial-' || m.codigo);
  end loop;
  perform set_config('techlab.via_funcao', 'off', true);
end $$;

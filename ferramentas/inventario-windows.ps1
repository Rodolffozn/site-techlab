# =====================================================================
# TECHLAB IA | inventario-windows.ps1  (Etapa 10, fase 2)
# Lê SOMENTE informações de hardware, mostra tudo na tela e só grava o
# arquivo se você concordar. Nada é enviado pela internet: você mesmo
# importa o arquivo no TECHLAB (Equipamento > Componentes > Importar).
#
# NÃO coleta: nome de usuário, senhas, endereço IP, endereço MAC,
# números de série, programas instalados ou arquivos pessoais.
#
# Como usar (computador de laboratório autorizado):
#   1. Clique com o botão direito neste arquivo > "Executar com o PowerShell".
#      Se o Windows bloquear, abra o PowerShell nesta pasta e rode:
#      powershell -ExecutionPolicy Bypass -File .\inventario-windows.ps1
#   2. Confira os dados exibidos e digite S para salvar.
#   3. O arquivo aparece na Área de Trabalho: inventario-techlab-AAAAMMDD-HHMM.json
# =====================================================================

$ErrorActionPreference = 'Stop'

function Ler($classe, $campos) {
    try { Get-CimInstance -ClassName $classe | Select-Object -Property $campos }
    catch { Write-Warning "Não foi possível ler $classe : $($_.Exception.Message)"; $null }
}

Write-Host ''
Write-Host 'TECHLAB IA - Inventário de hardware (somente leitura)' -ForegroundColor Cyan
Write-Host '-----------------------------------------------------'

$sistema = Ler 'Win32_ComputerSystem' @('Manufacturer', 'Model')
$dados = [ordered]@{
    origem            = 'techlab-inventario-windows'
    versao            = 1
    gerado_em         = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss')
    computador_modelo = if ($sistema) { "$($sistema.Manufacturer) $($sistema.Model)".Trim() } else { '' }
    processador       = Ler 'Win32_Processor' @('Name', 'NumberOfCores')
    placa_mae         = Ler 'Win32_BaseBoard' @('Manufacturer', 'Product')
    memoria           = @(Ler 'Win32_PhysicalMemory' @('Capacity', 'Speed', 'Manufacturer'))
    video             = @(Ler 'Win32_VideoController' @('Name'))
    discos            = @(Ler 'Win32_DiskDrive' @('Model', 'Size', 'MediaType'))
}

Write-Host "Computador : $($dados.computador_modelo)"
foreach ($p in @($dados.processador)) { if ($p) { Write-Host "Processador: $($p.Name) ($($p.NumberOfCores) núcleos)" } }
foreach ($b in @($dados.placa_mae)) { if ($b) { Write-Host "Placa-mãe  : $($b.Manufacturer) $($b.Product)" } }
foreach ($m in $dados.memoria) { if ($m) { Write-Host ("Memória    : {0} GB a {1} MT/s" -f [math]::Round($m.Capacity / 1GB), $m.Speed) } }
foreach ($v in $dados.video) { if ($v) { Write-Host "Vídeo      : $($v.Name)" } }
foreach ($d in $dados.discos) { if ($d) { Write-Host ("Disco      : {0} ({1} GB)" -f $d.Model, [math]::Round($d.Size / 1e9)) } }
Write-Host '-----------------------------------------------------'
Write-Host 'Só os dados acima serão gravados no arquivo.'

$resposta = Read-Host 'Deseja salvar o arquivo para importar no TECHLAB? (S/N)'
if ($resposta -notmatch '^[sS]') {
    Write-Host 'Nada foi salvo.' -ForegroundColor Yellow
    exit 0
}

$destino = Join-Path ([Environment]::GetFolderPath('Desktop')) ("inventario-techlab-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmm'))
$dados | ConvertTo-Json -Depth 4 | Out-File -FilePath $destino -Encoding utf8
Write-Host "Arquivo salvo em: $destino" -ForegroundColor Green
Write-Host 'No TECHLAB: abra o equipamento > aba Componentes > Importar inventário do Windows.'
Read-Host 'Pressione Enter para fechar'

# Gera "Red Beard Beer.exe" na pasta do projeto, com o compilador C# que já vem no Windows. Não baixa nada.
# Só é preciso rodar de novo se programa\Janela.cs mudar. Para mudanças em public\, basta F5 na janela.
param([string]$Saida)
$ErrorActionPreference='Stop'
$aqui=$PSScriptRoot;$proj=Split-Path $aqui;if(-not $Saida){$Saida=Join-Path $proj 'Red Beard Beer.exe'}
& (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe') /nologo /codepage:65001 /optimize+ /platform:x64 /target:winexe "/win32icon:$proj\public\icone.ico" "/win32manifest:$aqui\app.manifest" /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$proj\lib\Microsoft.Web.WebView2.Core.dll" "/r:$proj\lib\Microsoft.Web.WebView2.WinForms.dll" "/out:$Saida" "$aqui\Janela.cs"
if($LASTEXITCODE){throw 'Falha ao compilar'}
"Pronto: $Saida"

# Monta dist\Instalar Red Beard Beer.exe com o compilador C# que já vem no Windows. Não baixa nada.
# Uso: powershell -ExecutionPolicy Bypass -File instalador\montar.ps1
$ErrorActionPreference='Stop'
$aqui=$PSScriptRoot;$proj=Split-Path $aqui;$dist=Join-Path $aqui 'dist';$obj=Join-Path $dist 'obj'
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(Test-Path $obj){Remove-Item $obj -Recurse -Force}
$app=New-Item -ItemType Directory -Force (Join-Path $obj 'app')
$ico=Join-Path $proj 'public\icone.ico';$man=Join-Path $proj 'programa\app.manifest'
$comum='/nologo','/codepage:65001','/optimize+','/platform:x64','/target:winexe',"/win32icon:$ico","/win32manifest:$man",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.IO.Compression.dll','/r:Microsoft.CSharp.dll','/r:System.Core.dll'
function Compilar([string[]]$a){& $csc $comum $a;if($LASTEXITCODE){throw 'Falha ao compilar'}}
& (Join-Path $proj 'programa\montar.ps1') -Saida "$app\Red Beard Beer.exe" | Out-Null
Compilar '/define:DESINSTALAR',"/out:$app\Desinstalar.exe","$aqui\Instalador.cs"
# lista fechada: a pasta dados (receitas) nunca entra no pacote
foreach($d in 'public','lib'){Copy-Item (Join-Path $proj $d) $app -Recurse}
Add-Type -AssemblyName System.IO.Compression,System.IO.Compression.FileSystem
$zip=Join-Path $obj 'pacote.zip';$z=[IO.Compression.ZipFile]::Open($zip,'Create')
try{Get-ChildItem $app -Recurse -File|ForEach-Object{[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,$_.FullName,$_.FullName.Substring($app.FullName.Length+1).Replace('\','/'),'Optimal')}}finally{$z.Dispose()}
$saida=Join-Path $dist 'Instalar Red Beard Beer.exe'
Compilar "/out:$saida","/resource:$zip,pacote.zip","/resource:$proj\public\icone.png,icone.png","$aqui\Instalador.cs"
Remove-Item $obj -Recurse -Force
'{0}  ({1:N1} MB)' -f $saida,((Get-Item $saida).Length/1MB)

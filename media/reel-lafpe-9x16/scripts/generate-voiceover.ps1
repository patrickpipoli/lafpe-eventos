<#
.SYNOPSIS
  Gera uma prévia local de narração em PT-BR para o Reel 9:16 da LAFPE Eventos Esportivos.
  Tenta primeiro Edge Neural TTS (edge-tts) para voz neural humanizada; se não estiver instalado,
  usa Windows SpeechSynthesizer (SAPI) em pt-BR como rascunho de timing.
.NOTES
  Os arquivos gerados em media\reel-lafpe-9x16\renders\ são ignorados no Git (.gitignore).
#>

param(
  [string]$Voice = "pt-BR-AntonioNeural",
  [string]$Rate = "+4%"
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$reelDir = Split-Path -Parent $scriptDir
$rendersDir = Join-Path $reelDir "renders"
New-Item -ItemType Directory -Force -Path $rendersDir | Out-Null

$narrationLines = @(
  "A LAFPE Eventos Esportivos agora tem uma plataforma para quem joga e para quem acompanha cada lance.",
  "Aqui, torcedor e atleta acompanham tabela, mata-mata, artilharia, cartões, suspensos e elencos direto no celular, sem complicação.",
  "E não para por aí: dá para acompanhar o campeonato de Iguape e outros campeonatos da liga no mesmo lugar.",
  "Placares, horários e atualizações de partidas, incluindo adiamentos, ficam claros para todo mundo.",
  "Acompanhe as competições da LAFPE Eventos Esportivos. Plataforma desenvolvida pela Digital Lab."
)
$fullText = $narrationLines -join " "

$edgeTts = Get-Command edge-tts -ErrorAction SilentlyContinue
if ($edgeTts) {
  $outMp3 = Join-Path $rendersDir "lafpe-reel-narration-ptbr.mp3"
  Write-Host "Gerando locução neural PT-BR via edge-tts ($Voice, rate $Rate)..."
  & edge-tts --voice $Voice --rate=$Rate --text $fullText --write-media $outMp3
  Write-Host "Concluído: $outMp3"
  exit 0
}

Write-Host "edge-tts não encontrado. Gerando rascunho de timing via Windows Speech (SAPI)..."
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$ptVoice = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like "pt-BR*" } | Select-Object -First 1
if ($ptVoice) {
  $synth.SelectVoice($ptVoice.VoiceInfo.Name)
}
$synth.Rate = 1
$outWav = Join-Path $rendersDir "lafpe-reel-narration-draft.wav"
$synth.SetOutputToWaveFile($outWav)
$synth.Speak($fullText)
$synth.Dispose()
Write-Host "Rascunho gerado: $outWav"
Write-Host "Dica: para voz neural PT-BR de estúdio, instale edge-tts (pip install edge-tts) ou grave com locutor humano usando narration-ptbr.txt."

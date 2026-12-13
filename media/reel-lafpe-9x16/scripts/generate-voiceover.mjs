import { createWriteStream, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const reelDir = dirname(__dirname)
const outDir = join(reelDir, 'public', 'audio')
mkdirSync(outDir, { recursive: true })

// Voz neural brasileira natural, direta e esportiva
const VOICE = process.env.VOICE || 'pt-BR-AntonioNeural'

// Sigla "LAFPE" soletrada em português ("Éle A Éfe Pê É") sem vírgulas para fluidez natural
const SCENE_LINES = [
  {
    file: 'cena-1.mp3',
    rate: '+12%',
    budgetSec: 6.5,
    text: 'A Éle A Éfe Pê É Eventos Esportivos agora tem uma plataforma para quem joga e para quem acompanha cada lance.',
  },
  {
    file: 'cena-2.mp3',
    rate: '+10%',
    budgetSec: 8.5,
    text: 'Aqui, torcedor e atleta acompanham tabela, mata-mata, artilharia, cartões, suspensos e elencos direto no celular, sem complicação.',
  },
  {
    file: 'cena-3.mp3',
    rate: '+8%',
    budgetSec: 7.0,
    text: 'E não para por aí: dá para acompanhar o campeonato de Iguape e outros campeonatos da liga no mesmo lugar.',
  },
  {
    file: 'cena-4.mp3',
    rate: '+8%',
    budgetSec: 7.0,
    text: 'Placares, horários e atualizações de partidas, incluindo adiamentos, ficam claros para todo mundo.',
  },
  {
    file: 'cena-5.mp3',
    rate: '+12%',
    budgetSec: 6.5,
    text: 'Acompanhe as competições da Éle A Éfe Pê É Eventos Esportivos. Plataforma desenvolvida pela Digital Lab.',
  },
]

async function synthClip(tts, item) {
  const outPath = join(outDir, item.file)
  const { audioStream } = tts.toStream(item.text, { rate: item.rate })
  await new Promise((resolve, reject) => {
    const ws = createWriteStream(outPath)
    audioStream.pipe(ws)
    ws.on('finish', resolve)
    ws.on('error', reject)
    audioStream.on('error', reject)
  })
  const bytes = statSync(outPath).size
  // 96 kbps CBR MP3 => 12,000 bytes/sec
  const estSec = bytes / 12000
  console.log(
    `[OK] ${item.file} | ${(bytes / 1024).toFixed(1)} KB | ~${estSec.toFixed(2)}s (budget ${item.budgetSec.toFixed(1)}s) | rate ${item.rate}`,
  )
}

async function main() {
  const tts = new MsEdgeTTS()
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3)
  console.log(`Gerando 5 faixas neurais PT-BR (${VOICE}) em ${outDir}...`)
  for (const item of SCENE_LINES) {
    await synthClip(tts, item)
  }
  tts.close()
  console.log('Locução PT-BR concluída!')
}

main().catch((err) => {
  console.error('Erro ao gerar locução:', err)
  process.exit(1)
})

export const WIDTH = 1080
export const HEIGHT = 1920
export const FPS = 30
export const TOTAL_FRAMES = 1140 // 38.0s synced to natural PT-BR narration (L-A-F-P-E spelled out)
export const TOTAL_SECONDS = TOTAL_FRAMES / FPS

export const COLORS = {
  pitch950: '#0A0B0D',
  pitch900: '#13151A',
  pitch800: '#1D2027',
  pitch700: '#2B2F38',
  gold500: '#F5C400',
  gold400: '#FFD426',
  gold100: '#FEF6D4',
  white: '#FFFFFF',
  inkMuted: '#B8C0CC',
  inkSoft: '#8A93A3',
  qual600: '#15945D',
  qual400: '#4ADE80',
  red600: '#DC2626',
  redSoft: '#FCA5A5',
  amber500: '#F59E0B',
  amber100: '#FEF3C7',
} as const

export const FONTS = {
  display: '"Sora", "Segoe UI", system-ui, sans-serif',
  score: '"Barlow Condensed", "Sora", system-ui, sans-serif',
  body: '"Manrope", "Segoe UI", system-ui, sans-serif',
} as const

export interface SceneMeta {
  id: string
  number: number
  label: string
  startFrame: number
  durationInFrames: number
  audioFile: string
  caption: string
  narration: string
}

export const SCENES: SceneMeta[] = [
  {
    id: 'cena-1',
    number: 1,
    label: 'CENA 1 • ABERTURA',
    startFrame: 0,
    durationInFrames: 210, // 0.0s - 7.0s (audio ~6.50s)
    audioFile: 'audio/cena-1.mp3',
    caption: 'LAFPE Eventos Esportivos: tudo na palma da mão.',
    narration:
      'A L-A-F-P-E Eventos Esportivos agora tem uma plataforma para quem joga e para quem acompanha cada lance.',
  },
  {
    id: 'cena-2',
    number: 2,
    label: 'CENA 2 • NO CELULAR',
    startFrame: 210,
    durationInFrames: 285, // 7.0s - 16.5s (audio ~9.07s)
    audioFile: 'audio/cena-2.mp3',
    caption: 'Tabela, mata-mata, artilharia, cartões e elencos no celular.',
    narration:
      'Aqui, torcedor e atleta acompanham tabela, mata-mata, artilharia, cartões, suspensos e elencos direto no celular, sem complicação.',
  },
  {
    id: 'cena-3',
    number: 3,
    label: 'CENA 3 • A LIGA',
    startFrame: 495,
    durationInFrames: 195, // 16.5s - 23.0s (audio ~6.12s)
    audioFile: 'audio/cena-3.mp3',
    caption: 'Iguape e outros campeonatos da liga em um só lugar.',
    narration:
      'E não para por aí: dá para acompanhar o campeonato de Iguape e outros campeonatos da liga no mesmo lugar.',
  },
  {
    id: 'cena-4',
    number: 4,
    label: 'CENA 4 • TEMPO REAL',
    startFrame: 690,
    durationInFrames: 216, // 23.0s - 30.2s (audio ~6.74s)
    audioFile: 'audio/cena-4.mp3',
    caption: 'Placares, agenda e atualizações em tempo real.',
    narration:
      'Placares, horários e atualizações de partidas, incluindo adiamentos, ficam claros para todo mundo.',
  },
  {
    id: 'cena-5',
    number: 5,
    label: 'CENA 5 • @LAFPEEVENTOS',
    startFrame: 906,
    durationInFrames: 234, // 30.2s - 38.0s (audio ~7.39s)
    audioFile: 'audio/cena-5.mp3',
    caption: '@lafpeeventos • Desenvolvido por Digital Lab (somosdigitallab.site)',
    narration:
      'Acompanhe as competições da L-A-F-P-E Eventos Esportivos. Plataforma desenvolvida pela Digital Lab.',
  },
]

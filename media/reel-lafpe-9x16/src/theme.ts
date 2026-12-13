export const WIDTH = 1080
export const HEIGHT = 1920
export const FPS = 30
export const TOTAL_SECONDS = 32
export const TOTAL_FRAMES = TOTAL_SECONDS * FPS // 960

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
  caption: string
  narration: string
}

export const SCENES: SceneMeta[] = [
  {
    id: 'cena-1',
    number: 1,
    label: 'CENA 1 • ABERTURA',
    startFrame: 0,
    durationInFrames: 150, // 0s - 5s
    caption: 'LAFPE Eventos Esportivos: tudo na palma da mão.',
    narration:
      'A LAFPE Eventos Esportivos agora tem uma plataforma para quem joga e para quem acompanha cada lance.',
  },
  {
    id: 'cena-2',
    number: 2,
    label: 'CENA 2 • NO CELULAR',
    startFrame: 150,
    durationInFrames: 210, // 5s - 12s
    caption: 'Tabela, mata-mata, artilharia, cartões e elencos no celular.',
    narration:
      'Aqui, torcedor e atleta acompanham tabela, mata-mata, artilharia, cartões, suspensos e elencos direto no celular, sem complicação.',
  },
  {
    id: 'cena-3',
    number: 3,
    label: 'CENA 3 • A LIGA',
    startFrame: 360,
    durationInFrames: 240, // 12s - 20s
    caption: 'Iguape e outros campeonatos da liga em um só lugar.',
    narration:
      'E não para por aí: dá para acompanhar o campeonato de Iguape e outros campeonatos da liga no mesmo lugar.',
  },
  {
    id: 'cena-4',
    number: 4,
    label: 'CENA 4 • TEMPO REAL',
    startFrame: 600,
    durationInFrames: 210, // 20s - 27s
    caption: 'Placares, agenda e atualizações em tempo real.',
    narration:
      'Placares, horários e atualizações de partidas, incluindo adiamentos, ficam claros para todo mundo.',
  },
  {
    id: 'cena-5',
    number: 5,
    label: 'CENA 5 • @LAFPEEVENTOS',
    startFrame: 810,
    durationInFrames: 150, // 27s - 32s
    caption: '@lafpeeventos • Desenvolvido por Digital Lab (somosdigitallab.site)',
    narration:
      'Acompanhe as competições da LAFPE Eventos Esportivos. Plataforma desenvolvida pela Digital Lab.',
  },
]

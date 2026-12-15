import type {
  ActiveSuspension,
  Athlete,
  BaselineCardEntry,
  Championship,
  ChampionshipDataset,
  Match,
  MemberRole,
  Team,
} from '../types/domain'
import { mergeOfficialRosters } from '../utils/rosterMerge'
import { IGUAPE_2026_REGULATION } from './iguapeRegulation2026'
import { OFFICIAL_ROSTERS_2026 } from './officialRosters2026'

export const BOLETIM_16_CHAMPIONSHIP_ID = 'iguape-amador-livre-2026'

const CREATED_AT = '2026-12-09T18:00:00.000Z'

const TEAMS_SPEC: Array<{
  id: string
  groupId: 'grupo-1' | 'grupo-2'
  name: string
  shortName: string
  primaryColor: string
  accentColor: string
  logoUrl?: string
}> = [
  // Grupo I
  { id: 'aloha', groupId: 'grupo-1', name: 'ALOHA', shortName: 'ALO', primaryColor: '#0F684C', accentColor: '#F59E0B', logoUrl: '/logos/iguape/aloha.png' },
  { id: 'nacional', groupId: 'grupo-1', name: 'NACIONAL', shortName: 'NAC', primaryColor: '#1D4ED8', accentColor: '#DC2626', logoUrl: '/logos/iguape/nacional.png' },
  { id: 'atletico-juniors', groupId: 'grupo-1', name: 'ATLÉTICO JUNIORS', shortName: 'ATJ', primaryColor: '#B91C1C', accentColor: '#111827', logoUrl: '/logos/iguape/atletico-juniors.png' },
  { id: 'atletico-icaparano', groupId: 'grupo-1', name: 'ATLÉTICO ICAPARANO', shortName: 'ICA', primaryColor: '#15803D', accentColor: '#FACC15', logoUrl: '/logos/iguape/atletico-icaparano.png' },
  { id: 'fenix', groupId: 'grupo-1', name: 'FENIX', shortName: 'FEN', primaryColor: '#C2410C', accentColor: '#FDE047', logoUrl: '/logos/iguape/fenix.png' },
  { id: 'bar-sem-lona', groupId: 'grupo-1', name: 'BAR SEM LONA', shortName: 'BSL', primaryColor: '#374151', accentColor: '#F59E0B', logoUrl: '/logos/iguape/bar-sem-lona.png' },
  { id: 'fonte', groupId: 'grupo-1', name: 'FONTE', shortName: 'FON', primaryColor: '#0369A1', accentColor: '#E0F2FE', logoUrl: '/logos/iguape/fonte.png' },
  // Grupo II
  { id: 'resenha', groupId: 'grupo-2', name: 'RESENHA', shortName: 'RES', primaryColor: '#111827', accentColor: '#10B981', logoUrl: '/logos/iguape/resenha.png' },
  { id: 'alianca', groupId: 'grupo-2', name: 'ALIANÇA', shortName: 'ALI', primaryColor: '#047857', accentColor: '#FFFFFF', logoUrl: '/logos/iguape/alianca.png' },
  { id: 'unesp', groupId: 'grupo-2', name: 'UNESP', shortName: 'UNE', primaryColor: '#0284C7', accentColor: '#F8FAFC', logoUrl: '/logos/iguape/unesp.png' },
  { id: 'beira-rio', groupId: 'grupo-2', name: 'BEIRA RIO', shortName: 'BRI', primaryColor: '#991B1B', accentColor: '#FCA5A5', logoUrl: '/logos/iguape/beira-rio.png' },
  { id: 'corinthians', groupId: 'grupo-2', name: 'CORINTHIANS', shortName: 'COR', primaryColor: '#18181B', accentColor: '#E4E4E7', logoUrl: '/logos/iguape/corinthians.png' },
  { id: 'real-sintonia', groupId: 'grupo-2', name: 'REAL SINTONIA', shortName: 'RSI', primaryColor: '#92400E', accentColor: '#FDE68A', logoUrl: '/logos/iguape/real-sintonia.png' },
]

const teams: Team[] = TEAMS_SPEC.map((t) => ({
  ...t,
  championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
}))

const championship: Championship = {
  id: BOLETIM_16_CHAMPIONSHIP_ID,
  name: 'Campeonato Iguapense de Futebol Amador Livre 2026',
  shortName: 'Iguapense Amador Livre 2026',
  city: 'Iguape — SP',
  season: '2026',
  realization: 'Prefeitura Municipal de Iguape',
  organizer: 'LAFPE – Eventos Esportivos',
  contactPhone: '(13) 99772-7919',
  instagramHandle: '@lafpeeventos',
  bulletinLabel: 'Boletim 16 Amador Livre',
  bulletinDate: '2026-12-09',
  status: 'knockout',
  rules: {
    pointsWin: 3,
    pointsDraw: 1,
    pointsLoss: 0,
    yellowCardSuspensionLimit: 3,
    redCardSuspensionGames: 1,
    qualifiersPerGroupDefault: 4,
  },
  groups: [
    {
      id: 'grupo-1',
      name: 'Grupo I',
      teamIds: ['aloha', 'nacional', 'atletico-juniors', 'atletico-icaparano', 'fenix', 'bar-sem-lona', 'fonte'],
      qualifiersCount: 4,
      eliminatedCount: 3,
    },
    {
      id: 'grupo-2',
      name: 'Grupo II',
      teamIds: ['resenha', 'alianca', 'unesp', 'beira-rio', 'corinthians', 'real-sintonia'],
      qualifiersCount: 4,
      eliminatedCount: 2,
    },
  ],
  standingsMode: 'official_bulletin',
  officialStandings: {
    'grupo-1': [
      { teamId: 'aloha', played: 6, points: 16, wins: 5, draws: 1, losses: 0, goalDiff: 17, goalsFor: 23, goalsAgainst: 6, redCards: 1, yellowCards: 13 },
      { teamId: 'nacional', played: 6, points: 15, wins: 5, draws: 0, losses: 1, goalDiff: 7, goalsFor: 15, goalsAgainst: 8, redCards: 2, yellowCards: 16 },
      { teamId: 'atletico-juniors', played: 6, points: 13, wins: 4, draws: 1, losses: 1, goalDiff: 13, goalsFor: 19, goalsAgainst: 6, redCards: 1, yellowCards: 7 },
      { teamId: 'atletico-icaparano', played: 6, points: 6, wins: 2, draws: 0, losses: 4, goalDiff: -2, goalsFor: 11, goalsAgainst: 13, redCards: 2, yellowCards: 6 },
      { teamId: 'fenix', played: 6, points: 6, wins: 2, draws: 0, losses: 4, goalDiff: -8, goalsFor: 12, goalsAgainst: 20, redCards: 1, yellowCards: 9 },
      { teamId: 'bar-sem-lona', played: 6, points: 3, wins: 1, draws: 0, losses: 5, goalDiff: -13, goalsFor: 6, goalsAgainst: 19, redCards: 2, yellowCards: 6 },
      { teamId: 'fonte', played: 6, points: 3, wins: 1, draws: 0, losses: 5, goalDiff: -15, goalsFor: 6, goalsAgainst: 21, redCards: 2, yellowCards: 4 },
    ],
    'grupo-2': [
      { teamId: 'resenha', played: 5, points: 15, wins: 5, draws: 0, losses: 0, goalDiff: 16, goalsFor: 17, goalsAgainst: 1, redCards: 2, yellowCards: 5 },
      { teamId: 'alianca', played: 5, points: 9, wins: 3, draws: 0, losses: 2, goalDiff: 5, goalsFor: 11, goalsAgainst: 6, redCards: 1, yellowCards: 6 },
      { teamId: 'unesp', played: 5, points: 9, wins: 3, draws: 0, losses: 2, goalDiff: 1, goalsFor: 8, goalsAgainst: 7, redCards: 1, yellowCards: 17 },
      { teamId: 'beira-rio', played: 5, points: 7, wins: 2, draws: 1, losses: 2, goalDiff: -4, goalsFor: 6, goalsAgainst: 10, redCards: 0, yellowCards: 11 },
      { teamId: 'corinthians', played: 5, points: 3, wins: 1, draws: 0, losses: 4, goalDiff: -9, goalsFor: 10, goalsAgainst: 12, redCards: 2, yellowCards: 11 },
      { teamId: 'real-sintonia', played: 5, points: 1, wins: 0, draws: 1, losses: 3, goalDiff: -9, goalsFor: 1, goalsAgainst: 10, redCards: 2, yellowCards: 10 },
    ],
  },
  regulation: IGUAPE_2026_REGULATION,
  baselineOwnGoals: 2,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
}

// Helper para montar somente atletas e comissão técnica presentes no Boletim 16 (sem inventar elenco)
interface AthleteSeedInput {
  teamId: string
  name: string
  role?: MemberRole
  goals?: number
  yellows?: Array<{ date: string; served?: boolean; servedDate?: string }>
  reds?: Array<{ date: string; served?: boolean; servedDate?: string; notes?: string }>
  suspensions?: Array<{ reason: string; gamesTotal: number; sourceDate?: string }>
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function buildAthletes(entries: AthleteSeedInput[]): Athlete[] {
  return entries.map((entry, idx) => {
    const id = `ath-${entry.teamId}-${slugify(entry.name)}`
    const baselineYellowCards: BaselineCardEntry[] = (entry.yellows ?? []).map((y, yi) => ({
      id: `${id}-yc-${yi + 1}`,
      date: y.date,
      served: y.served,
      servedDate: y.servedDate,
    }))
    const baselineRedCards: BaselineCardEntry[] = (entry.reds ?? []).map((r, ri) => ({
      id: `${id}-rc-${ri + 1}`,
      date: r.date,
      served: r.served,
      servedDate: r.servedDate,
      notes: r.notes,
    }))
    const suspensions: ActiveSuspension[] = (entry.suspensions ?? []).map((s, si) => ({
      id: `${id}-susp-${si + 1}`,
      reason: s.reason,
      gamesTotal: s.gamesTotal,
      gamesRemaining: s.gamesTotal,
      sourceDate: s.sourceDate,
      active: true,
    }))

    return {
      id: `${id}-${idx + 1}`,
      championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
      teamId: entry.teamId,
      name: entry.name,
      role: entry.role ?? 'athlete',
      registrationSource: 'boletim_16',
      registeredAt: CREATED_AT,
      baselineGoals: entry.goals ?? 0,
      baselineYellowCards,
      baselineRedCards,
      suspensions,
    }
  })
}

const KNOWN_BOLETIM_16_MEMBERS: AthleteSeedInput[] = [
  // ==================== ALOHA (Grupo I) ====================
  { teamId: 'aloha', name: 'JONATHA LÁZARO MARQUES', goals: 5, yellows: [{ date: '20/10/2026' }] },
  { teamId: 'aloha', name: 'ROBSON AUGUSTO ALVES', goals: 4 },
  { teamId: 'aloha', name: 'SAMER NUNES', goals: 3 },
  { teamId: 'aloha', name: 'FERNANDO DE MEDEIROS', goals: 2 },
  { teamId: 'aloha', name: 'GUSTAVO DE OLIVEIRA BARBOSA', goals: 2, yellows: [{ date: '19/08/2026' }, { date: '30/08/2026' }] },
  { teamId: 'aloha', name: 'MATHEUS HENRIQUE DOS SANTOS', goals: 1, yellows: [{ date: '30/08/2026' }] },
  { teamId: 'aloha', name: 'RENAN SEVERINO DA SILVA', goals: 1 },
  { teamId: 'aloha', name: 'RENAN VICTOR DE PONTES', goals: 1, yellows: [{ date: '20/10/2026' }] },
  { teamId: 'aloha', name: 'WELLINGTON CARLOS CASANOVA', goals: 1 },
  { teamId: 'aloha', name: 'BRENO SOUZA MAGALHÃES', yellows: [{ date: '19/08/2026' }] },
  { teamId: 'aloha', name: 'BRUNO GONÇALVES ROCHA', yellows: [{ date: '30/08/2026' }, { date: '20/10/2026' }] },
  { teamId: 'aloha', name: 'MATHEUS AGUIAR PEREIRA', yellows: [{ date: '20/10/2026' }] },
  { teamId: 'aloha', name: 'PEDRO HENRIQUE VEIGA', yellows: [{ date: '27/09/2026' }] },
  { teamId: 'aloha', name: 'VINICIUS PEREIRA ROSA', yellows: [{ date: '30/08/2026' }, { date: '20/10/2026' }] },
  { teamId: 'aloha', name: 'VITOR RENAN RIBEIRO', yellows: [{ date: '19/08/2026' }] },
  { teamId: 'aloha', name: 'VICTOR DENIGRI', role: 'staff', reds: [{ date: '30/08/2026', served: true, servedDate: '27/09/2026' }] },

  // ==================== NACIONAL (Grupo I) ====================
  { teamId: 'nacional', name: 'LYSANDER DE AGUIAR MACIEL', goals: 5, yellows: [{ date: '27/09/2026' }] },
  { teamId: 'nacional', name: 'CAIO DE OLIVEIRA AGUIAR', goals: 2, yellows: [{ date: '22/11/2026' }] },
  { teamId: 'nacional', name: 'VITOR HUGO PEREIRA', goals: 2, yellows: [{ date: '30/08/2026' }] },
  { teamId: 'nacional', name: 'ALESSANDRO DINIZ', goals: 1 },
  { teamId: 'nacional', name: 'GREGORY CARVALHO', goals: 1, yellows: [{ date: '27/09/2026' }] },
  { teamId: 'nacional', name: 'GUILHERME FRANCISCO', goals: 1 },
  { teamId: 'nacional', name: 'JOÃO VITOR MORATO', goals: 1, yellows: [{ date: '15/11/2026' }] },
  { teamId: 'nacional', name: 'NÍCOLAS RICARDO RAMOS', goals: 1, yellows: [{ date: '15/11/2026' }] },
  {
    teamId: 'nacional',
    name: 'CAIQUE DIAS DE FARIAS',
    yellows: [{ date: '11/10/2026' }],
    reds: [{ date: '22/11/2026', served: false }],
    suspensions: [{ reason: '01 CV (22/11/2026)', gamesTotal: 1, sourceDate: '22/11/2026' }],
  },
  {
    teamId: 'nacional',
    name: 'CLAUDIO PEREIRA DE AGUIAR',
    yellows: [{ date: '22/11/2026' }],
    reds: [{ date: '27/09/2026', served: true, servedDate: '11/10/2026' }],
  },
  {
    teamId: 'nacional',
    name: 'IGOR DE RAMOS AGUIAR',
    yellows: [
      { date: '30/08/2026', served: true, servedDate: '15/11/2026' },
      { date: '27/09/2026', served: true, servedDate: '15/11/2026' },
      { date: '11/10/2026', served: true, servedDate: '15/11/2026' },
    ],
  },
  { teamId: 'nacional', name: 'RODIERIO SANTOS', yellows: [{ date: '11/10/2026' }] },
  { teamId: 'nacional', name: 'ROMULO MACIEL MARCELINO', yellows: [{ date: '18/11/2026' }] },
  { teamId: 'nacional', name: 'THIAGO DE ALMEIDA', yellows: [{ date: '18/11/2026' }] },
  {
    teamId: 'nacional',
    name: 'WYSTON CAMPOS DE AGUIAR',
    yellows: [
      { date: '30/08/2026', served: true, servedDate: '22/11/2026' },
      { date: '30/08/2026', served: true, servedDate: '22/11/2026' },
      { date: '18/11/2026', served: true, servedDate: '22/11/2026' },
    ],
  },

  // ==================== ATLÉTICO JUNIORS (Grupo I) ====================
  { teamId: 'atletico-juniors', name: 'MATHEUS GOMES DAVIES', goals: 6, yellows: [{ date: '27/09/2026' }] },
  { teamId: 'atletico-juniors', name: 'AILTON CÉSAR', goals: 4, yellows: [{ date: '20/10/2026' }, { date: '22/11/2026' }] },
  { teamId: 'atletico-juniors', name: 'FLÁVIO HENRIQUE CAMARGO', goals: 2, yellows: [{ date: '23/08/2026' }] },
  { teamId: 'atletico-juniors', name: 'JEFERSON LUIZ MAIA', goals: 2 },
  { teamId: 'atletico-juniors', name: 'CARLOS DANIEL', goals: 1 },
  { teamId: 'atletico-juniors', name: 'FABIO HENRIQUE', goals: 1 },
  { teamId: 'atletico-juniors', name: 'GABRIEL PATRICK', goals: 1, yellows: [{ date: '30/08/2026' }] },
  { teamId: 'atletico-juniors', name: 'HUGO VICTOR RODRIGUES', goals: 1 },
  { teamId: 'atletico-juniors', name: 'SAMUEL KUSNIER', goals: 1, yellows: [{ date: '27/09/2026' }] },
  { teamId: 'atletico-juniors', name: 'JOÃO MARCOS CARNEIRO', yellows: [{ date: '20/10/2026' }] },
  { teamId: 'atletico-juniors', name: 'MAURICIO RIBEIRO', reds: [{ date: '15/11/2026', served: true, servedDate: '22/11/2026' }] },

  // ==================== ATLÉTICO ICAPARANO (Grupo I) ====================
  { teamId: 'atletico-icaparano', name: 'WESLLEY MACIEL DE CAMPOS', goals: 3, yellows: [{ date: '11/10/2026' }] },
  { teamId: 'atletico-icaparano', name: 'PAULO HENRIQUE MUNIZ', goals: 2 },
  { teamId: 'atletico-icaparano', name: 'RAFAEL DA SILVA TRUDES', goals: 2 },
  { teamId: 'atletico-icaparano', name: 'ALFREDO SILVA SIMEÃO', goals: 1 },
  { teamId: 'atletico-icaparano', name: 'CLAUDOMIRO SILVA', goals: 1 },
  { teamId: 'atletico-icaparano', name: 'GABRIEL DA COSTA', goals: 1 },
  { teamId: 'atletico-icaparano', name: 'OTÁVIO KAYKY', goals: 1 },
  { teamId: 'atletico-icaparano', name: 'ANDERSON GALDINO AMORIM', yellows: [{ date: '15/11/2026' }] },
  { teamId: 'atletico-icaparano', name: 'FELIPE LIMA DA SILVA', yellows: [{ date: '27/09/2026' }] },
  { teamId: 'atletico-icaparano', name: 'MATHEUS AGUIAR LIMA', yellows: [{ date: '21/08/2026' }] },
  {
    teamId: 'atletico-icaparano',
    name: 'RODOLFO LEOCÁDIO DAS NEVES',
    yellows: [{ date: '21/08/2026' }],
    suspensions: [{ reason: 'Punição disciplinar (Boletim 16)', gamesTotal: 5 }],
  },
  {
    teamId: 'atletico-icaparano',
    name: 'ROGER WILLIE DE MATOS',
    reds: [
      { date: '11/10/2026', served: true, servedDate: '21/10/2026' },
      { date: '11/10/2026', served: false },
    ],
    suspensions: [{ reason: '01 CV (11/10/2026)', gamesTotal: 1, sourceDate: '11/10/2026' }],
  },
  { teamId: 'atletico-icaparano', name: 'THIAGO RIO BRANCO PONTES', yellows: [{ date: '21/08/2026' }] },

  // ==================== FENIX (Grupo I) ====================
  { teamId: 'fenix', name: 'MARCOS VINICIUS DE CAMARGO', goals: 4, yellows: [{ date: '27/09/2026' }, { date: '21/10/2026' }] },
  { teamId: 'fenix', name: 'ASAEL MARINHEIRO', goals: 2, yellows: [{ date: '30/08/2026' }] },
  { teamId: 'fenix', name: 'MAURICIO DE LIMA OLIVEIRA', goals: 2, yellows: [{ date: '19/08/2026' }] },
  { teamId: 'fenix', name: 'CELSO FERREIRA VENÂNCIO', goals: 1, yellows: [{ date: '15/11/2026' }] },
  { teamId: 'fenix', name: 'HEBERTTY DA CONCEIÇÃO', goals: 1, yellows: [{ date: '27/09/2026' }] },
  { teamId: 'fenix', name: 'MARCO ANTONIO DE SOUZA', goals: 1, yellows: [{ date: '21/10/2026' }] },
  { teamId: 'fenix', name: 'MATHIAS BUENO', goals: 1 },
  { teamId: 'fenix', name: 'PAULO HENRIQUE ROCHA', yellows: [{ date: '19/08/2026' }] },
  { teamId: 'fenix', name: 'MATTHAUS DE CAMARGO', reds: [{ date: '27/09/2026', served: true, servedDate: '11/10/2026' }] },

  // ==================== BAR SEM LONA (Grupo I) ====================
  { teamId: 'bar-sem-lona', name: 'DANILO CASTRO DA SILVA', goals: 3, reds: [{ date: '30/08/2026', served: true, servedDate: '11/10/2026' }] },
  { teamId: 'bar-sem-lona', name: 'JOÃO PEDRO RIBEIRO', goals: 1, yellows: [{ date: '30/08/2026' }] },
  { teamId: 'bar-sem-lona', name: 'LEONARDO JOSÉ', goals: 1 },
  { teamId: 'bar-sem-lona', name: 'WILLIAN FERREIRA DE LIMA', goals: 1 },
  { teamId: 'bar-sem-lona', name: 'DAVID CASTRO DA SILVA', yellows: [{ date: '30/08/2026' }] },
  { teamId: 'bar-sem-lona', name: 'DIEGO DE MEDEIROS', yellows: [{ date: '18/11/2026' }] },
  {
    teamId: 'bar-sem-lona',
    name: 'LEONARDO BARBOSA DA SILVA',
    reds: [{ date: '22/11/2026', served: false }],
    suspensions: [{ reason: '01 CV (22/11/2026)', gamesTotal: 1, sourceDate: '22/11/2026' }],
  },
  { teamId: 'bar-sem-lona', name: 'RAFAEL ANTONIO BENITEZ', yellows: [{ date: '15/11/2026' }] },
  { teamId: 'bar-sem-lona', name: 'RICHARD ALEXANDRE', yellows: [{ date: '18/11/2026' }] },
  { teamId: 'bar-sem-lona', name: 'WESLEY DOS SANTOS TOBIAS', yellows: [{ date: '30/08/2026' }] },

  // ==================== FONTE (Grupo I) ====================
  { teamId: 'fonte', name: 'FABIANO SENDES', goals: 1 },
  { teamId: 'fonte', name: 'FABRICIO PEREIRA SANDES', goals: 1, reds: [{ date: '30/08/2026', served: true, servedDate: '27/09/2026' }] },
  { teamId: 'fonte', name: 'HENRIQUE DA SILVA', goals: 1 },
  { teamId: 'fonte', name: 'ICARO CAVALCANTI', goals: 1 },
  { teamId: 'fonte', name: 'JOÃO GABRIEL', goals: 1 },
  { teamId: 'fonte', name: 'RICARDO SOUZA', goals: 1 },
  { teamId: 'fonte', name: 'GABRIEL ROBERTO DE AGUIAR', reds: [{ date: '27/09/2026', served: true, servedDate: '11/10/2026' }] },
  { teamId: 'fonte', name: 'LUCAS HENRIQUE DE AGUIAR', yellows: [{ date: '27/09/2026' }] },
  { teamId: 'fonte', name: 'MAYCON HERICH', yellows: [{ date: '15/11/2026' }] },
  { teamId: 'fonte', name: 'PAULO SÉRGIO GOMES', yellows: [{ date: '21/08/2026' }, { date: '30/08/2026' }] },
  { teamId: 'fonte', name: 'VITOR AUGUSTO', yellows: [{ date: '22/11/2026' }] },

  // ==================== RESENHA (Grupo II) ====================
  { teamId: 'resenha', name: 'GUILHERME MENDES', goals: 6 },
  { teamId: 'resenha', name: 'MATHEUS RICHARD PINA', goals: 3 },
  { teamId: 'resenha', name: 'GIOVANY RIBEIRO', goals: 1 },
  { teamId: 'resenha', name: 'JOÃO VITOR DE OLIVEIRA', goals: 1 },
  { teamId: 'resenha', name: 'LUIZ PAULO ALVES MACIEL', goals: 1 },
  { teamId: 'resenha', name: 'MATHEUS HENRIQUE MONTEIRO', goals: 1, yellows: [{ date: '10/10/2026' }] },
  { teamId: 'resenha', name: 'RAFAEL CAMPOS', goals: 1 },
  { teamId: 'resenha', name: 'AMAURI LISBOA', yellows: [{ date: '21/11/2026' }] },
  {
    teamId: 'resenha',
    name: 'DAVI DA SILVA GARCIA RIBEIRO',
    yellows: [{ date: '21/11/2026' }],
    reds: [{ date: '10/2026', served: true, servedDate: '18/10/2026' }],
  },
  { teamId: 'resenha', name: 'PAULO JOSÉ BATISTA', yellows: [{ date: '23/08/2026' }] },
  {
    teamId: 'resenha',
    name: 'PEDRO HENRIQUE LISBOA',
    yellows: [{ date: '21/11/2026' }],
    reds: [{ date: '23/08/2026', served: true, servedDate: '10/10/2026' }],
  },

  // ==================== ALIANÇA (Grupo II) ====================
  { teamId: 'alianca', name: 'WILLIAN RICARDO', goals: 3 },
  { teamId: 'alianca', name: 'THIAGO FOGAR', goals: 2 },
  { teamId: 'alianca', name: 'CARLOS HENRIQUE', goals: 1 },
  { teamId: 'alianca', name: 'GUILHERME YUKI', goals: 1 },
  { teamId: 'alianca', name: 'GUSTAVO DENDEVITZ', goals: 1 },
  { teamId: 'alianca', name: 'GUSTAVO FELIPE', goals: 1 },
  { teamId: 'alianca', name: 'RODRIGO DE CASTRO', goals: 1, yellows: [{ date: '21/11/2026' }] },
  { teamId: 'alianca', name: 'ITALO SILVA DE ALMEIDA', yellows: [{ date: '30/09/2026' }] },
  { teamId: 'alianca', name: 'MAYCON ALVES SIMPLICIO', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'alianca', name: 'THIAGO HONÓRIO', yellows: [{ date: '21/11/2026' }] },
  { teamId: 'alianca', name: 'WELLINGTON PEREIRA FISCHER', yellows: [{ date: '18/10/2026' }, { date: '21/11/2026' }] },
  { teamId: 'alianca', name: 'CARLOS MAGNO', role: 'staff', reds: [{ date: '21/11/2026', served: true, servedDate: '08/12/2026' }] },

  // ==================== UNESP (Grupo II) ====================
  { teamId: 'unesp', name: 'GABRIEL DOS SANTOS', goals: 3 },
  { teamId: 'unesp', name: 'DANILO CAMPOS SANTOS', goals: 1, yellows: [{ date: '06/07/2026' }] },
  { teamId: 'unesp', name: 'KAUE HENRIQUE', goals: 1 },
  { teamId: 'unesp', name: 'MICHEL DE ARAÚJO SILVA', goals: 1, yellows: [{ date: '06/12/2026' }] },
  { teamId: 'unesp', name: 'RONAN DE PAULA BRITO', goals: 1, yellows: [{ date: '06/12/2026' }] },
  { teamId: 'unesp', name: 'TIAGO DOS SANTOS', goals: 1 },
  { teamId: 'unesp', name: 'ALEXSANDER ALVES CARVALHO', yellows: [{ date: '22/10/2026' }] },
  { teamId: 'unesp', name: 'GLAUBER LIMA', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'unesp', name: 'JOÃO PAULO DE CARVALHO', yellows: [{ date: '06/12/2026' }] },
  { teamId: 'unesp', name: 'KAUE RIBEIRO', yellows: [{ date: '18/10/2026' }] },
  { teamId: 'unesp', name: 'KENNEDY RICARDO MESQUITA', yellows: [{ date: '22/10/2026' }] },
  { teamId: 'unesp', name: 'LUIZ MARCOS DE FONTES', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'unesp', name: 'MATHEUS CARVALHO', yellows: [{ date: '29/09/2026' }] },
  {
    teamId: 'unesp',
    name: 'MATHEUS CORREA',
    yellows: [
      { date: '29/09/2026', served: true, servedDate: '06/12/2026' },
      { date: '18/10/2026', served: true, servedDate: '06/12/2026' },
      { date: '22/10/2026', served: true, servedDate: '06/12/2026' },
    ],
  },
  { teamId: 'unesp', name: 'ANTONIO MARCOS NOLETO', role: 'staff', reds: [{ date: '22/10/2026', served: true, servedDate: '06/12/2026' }] },

  // ==================== BEIRA RIO (Grupo II) ====================
  { teamId: 'beira-rio', name: 'ADRIANO ALCIR BORGES PUPO', goals: 1, yellows: [{ date: '23/08/2026' }] },
  { teamId: 'beira-rio', name: 'IVAN RODRIGUES', goals: 1, yellows: [{ date: '29/09/2026' }] },
  { teamId: 'beira-rio', name: 'JOÃO ANTONIO VALLE RIBEIRO', goals: 1, yellows: [{ date: '23/08/2026' }] },
  { teamId: 'beira-rio', name: 'RODRIGO LIMA FRANÇA', goals: 1, yellows: [{ date: '29/09/2026' }, { date: '10/11/2026' }] },
  { teamId: 'beira-rio', name: 'RODRIGO LUIZ SANTANA', goals: 1 },
  { teamId: 'beira-rio', name: 'RYAN ANTONIO', goals: 1 },
  { teamId: 'beira-rio', name: 'ADRIANO ROCHA SARDINHA', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'beira-rio', name: 'CLAUDIO ROBERTO', yellows: [{ date: '18/10/2026' }] },
  { teamId: 'beira-rio', name: 'FRANK LUCAS FREITAS', yellows: [{ date: '10/10/2026' }, { date: '18/10/2026' }] },
  { teamId: 'beira-rio', name: 'JOÃO ANTONIO MARQUES', yellows: [{ date: '29/09/2026' }] },
  { teamId: 'beira-rio', name: 'KAWAN FREITAS FORTES', yellows: [{ date: '29/09/2026' }] },

  // ==================== CORINTHIANS (Grupo II) ====================
  { teamId: 'corinthians', name: 'FLANKLIN MARCELO', goals: 1 },
  { teamId: 'corinthians', name: 'JONATHAS JESUS', goals: 1 },
  { teamId: 'corinthians', name: 'WILLIAN MORALES', goals: 1, yellows: [{ date: '21/11/2026' }] },
  { teamId: 'corinthians', name: 'ADRIAN DA VEIGA', yellows: [{ date: '21/11/2026' }, { date: '06/12/2026' }] },
  { teamId: 'corinthians', name: 'DIEGO DA SILVA FEITOSA', yellows: [{ date: '23/08/2026' }, { date: '30/09/2026' }] },
  { teamId: 'corinthians', name: 'LEANDRO HENRIQUE BORGE', yellows: [{ date: '23/08/2026' }, { date: '06/12/2026' }] },
  { teamId: 'corinthians', name: 'MARCOS VINICIUS BARBOSA', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'corinthians', name: 'MAYCOLN AUGUSTO COLAÇO', reds: [{ date: '09/2026', served: true, servedDate: '18/10/2026' }] },
  { teamId: 'corinthians', name: 'TAWAN AUGUSTO MUNIZ', reds: [{ date: '2026', served: true, servedDate: '06/12/2026' }] },

  // ==================== REAL SINTONIA (Grupo II) ====================
  { teamId: 'real-sintonia', name: 'KAUA CAVALCANTI', goals: 1 },
  {
    teamId: 'real-sintonia',
    name: 'ASAEL DA SILVA TOBIAS',
    yellows: [{ date: '23/08/2026' }],
    reds: [{ date: '21/11/2026', served: true, servedDate: '06/12/2026' }],
  },
  { teamId: 'real-sintonia', name: 'CARLOS EDUARDO DA SILVA', yellows: [{ date: '21/11/2026' }] },
  { teamId: 'real-sintonia', name: 'CHRISTIAN DA SILVA', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'real-sintonia', name: 'HYGOR MOREIRA', yellows: [{ date: '21/11/2026' }] },
  { teamId: 'real-sintonia', name: 'JOÃO VICTOR', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'real-sintonia', name: 'LYNIKER DE AGUIAR', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'real-sintonia', name: 'RAFAEL AUGUSTO', yellows: [{ date: '23/08/2026' }] },
  { teamId: 'real-sintonia', name: 'ROBERT MARQUES DOS SANTOS', yellows: [{ date: '11/10/2026' }] },
  {
    teamId: 'real-sintonia',
    name: 'ROMÁRIO RAMOS FORMES',
    yellows: [{ date: '21/11/2026' }],
    reds: [{ date: '23/08/2026', served: true, servedDate: '18/10/2026' }],
  },
  { teamId: 'real-sintonia', name: 'WESLEY LOPES', yellows: [{ date: '22/10/2026' }] },
  { teamId: 'real-sintonia', name: 'GABRIEL APARECIDO AVELAR', role: 'staff', yellows: [{ date: '22/10/2026' }] },
]

const boletim16BaselineAthletes = buildAthletes(KNOWN_BOLETIM_16_MEMBERS)

const athletes = mergeOfficialRosters(
  boletim16BaselineAthletes,
  OFFICIAL_ROSTERS_2026,
  BOLETIM_16_CHAMPIONSHIP_ID,
  CREATED_AT,
).athletes

// [homeId, homeScore, awayId, awayScore, groupId, date, time, venue?]
const FIRST_PHASE_RAW: Array<
  [string, number, string, number, 'grupo-1' | 'grupo-2', string, string, string?]
> = [
  ['aloha', 6, 'fenix', 2, 'grupo-1', '2026-08-19', '19:30'],
  ['atletico-icaparano', 2, 'fonte', 1, 'grupo-1', '2026-08-21', '19:30'],
  ['atletico-juniors', 5, 'bar-sem-lona', 1, 'grupo-1', '2026-08-23', '15:00', 'Campo Municipal Pedico'],
  ['unesp', 2, 'alianca', 0, 'grupo-2', '2026-08-23', '11:00'],
  ['resenha', 5, 'corinthians', 0, 'grupo-2', '2026-08-23', '13:00'],
  ['beira-rio', 1, 'real-sintonia', 1, 'grupo-2', '2026-08-23', '15:00'],
  ['fonte', 1, 'bar-sem-lona', 0, 'grupo-1', '2026-08-30', '11:00'],
  ['aloha', 2, 'nacional', 1, 'grupo-1', '2026-08-30', '13:00'],
  ['fenix', 0, 'atletico-juniors', 6, 'grupo-1', '2026-08-30', '15:00'],
  ['nacional', 2, 'fenix', 1, 'grupo-1', '2026-09-27', '11:00'],
  ['atletico-juniors', 4, 'fonte', 2, 'grupo-1', '2026-09-27', '13:00'],
  ['atletico-icaparano', 1, 'aloha', 3, 'grupo-1', '2026-09-27', '15:00'],
  ['unesp', 1, 'beira-rio', 2, 'grupo-2', '2026-09-29', '19:00'],
  ['alianca', 3, 'corinthians', 0, 'grupo-2', '2026-09-30', '19:00'],
  ['resenha', 2, 'beira-rio', 0, 'grupo-2', '2026-10-10', '19:00'],
  ['aloha', 3, 'bar-sem-lona', 0, 'grupo-1', '2026-10-11', '11:00'],
  ['nacional', 4, 'atletico-icaparano', 2, 'grupo-1', '2026-10-11', '13:00'],
  ['beira-rio', 2, 'corinthians', 0, 'grupo-2', '2026-10-18', '11:00'],
  ['resenha', 4, 'unesp', 1, 'grupo-2', '2026-10-18', '13:00'],
  ['real-sintonia', 0, 'alianca', 2, 'grupo-2', '2026-10-18', '15:00'],
  ['atletico-juniors', 0, 'aloha', 0, 'grupo-1', '2026-10-20', '20:00'],
  ['unesp', 2, 'real-sintonia', 0, 'grupo-2', '2026-10-22', '20:00'],
  ['nacional', 3, 'fonte', 0, 'grupo-1', '2026-11-15', '11:00'],
  ['atletico-juniors', 2, 'atletico-icaparano', 0, 'grupo-1', '2026-11-15', '13:00'],
  ['fenix', 3, 'bar-sem-lona', 4, 'grupo-1', '2026-11-15', '15:00'],
  ['nacional', 2, 'bar-sem-lona', 1, 'grupo-1', '2026-11-18', '20:00'],
  ['resenha', 3, 'alianca', 0, 'grupo-2', '2026-11-21', '18:00'],
  ['corinthians', 2, 'real-sintonia', 0, 'grupo-2', '2026-11-21', '20:00'],
  ['atletico-juniors', 2, 'nacional', 3, 'grupo-1', '2026-11-22', '11:00'],
  ['atletico-icaparano', 4, 'bar-sem-lona', 0, 'grupo-1', '2026-11-22', '13:00'],
  ['fonte', 2, 'aloha', 9, 'grupo-1', '2026-11-22', '15:00'],
  ['resenha', 3, 'real-sintonia', 0, 'grupo-2', '2026-12-06', '11:00'],
  ['corinthians', 1, 'unesp', 2, 'grupo-2', '2026-12-06', '15:00'],
  ['alianca', 6, 'beira-rio', 1, 'grupo-2', '2026-12-08', '20:00'],
  // 2 jogos oficiais da Tabela Oficial (09/12/2026) que completam as 36 partidas da 1ª Fase
  ['fonte', 0, 'fenix', 3, 'grupo-1', '2026-10-11', '15:00'],
  ['atletico-icaparano', 2, 'fenix', 3, 'grupo-1', '2026-10-21', '20:00'],
]

const knockoutMatches: Match[] = [
  {
    id: 'qf-1-icaparano-resenha',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'quarter_final',
    roundLabel: 'Quartas de Final — Jogo 37',
    bracketSlot: 'QF1',
    homeTeamId: 'atletico-icaparano',
    awayTeamId: 'resenha',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-12',
    scheduledTime: '20:00',
    venue: 'Estádio Mangueirão',
    status: 'postponed',
    events: [],
    notes: 'Partida adiada (originalmente marcada para sáb., 12/12/2026 às 20:00) — nova data a definir.',
    updatedAt: CREATED_AT,
  },
  {
    id: 'qf-2-juniors-alianca',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'quarter_final',
    roundLabel: 'Quartas de Final — Jogo 38',
    bracketSlot: 'QF2',
    homeTeamId: 'atletico-juniors',
    awayTeamId: 'alianca',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-13',
    scheduledTime: '11:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
  {
    id: 'qf-3-nacional-unesp',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'quarter_final',
    roundLabel: 'Quartas de Final — Jogo 39',
    bracketSlot: 'QF3',
    homeTeamId: 'nacional',
    awayTeamId: 'unesp',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-13',
    scheduledTime: '13:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
  {
    id: 'qf-4-aloha-beira-rio',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'quarter_final',
    roundLabel: 'Quartas de Final — Jogo 40',
    bracketSlot: 'QF4',
    homeTeamId: 'aloha',
    awayTeamId: 'beira-rio',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-13',
    scheduledTime: '15:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
  {
    id: 'sf-1',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'semi_final',
    roundLabel: 'Semifinal 1 — Jogo 41',
    bracketSlot: 'SF1',
    homeTeamId: null,
    awayTeamId: null,
    homePlaceholder: 'Vencedor QF1 (Jogo 37)',
    awayPlaceholder: 'Vencedor QF3 (Jogo 39)',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-20',
    scheduledTime: '13:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
  {
    id: 'sf-2',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'semi_final',
    roundLabel: 'Semifinal 2 — Jogo 42',
    bracketSlot: 'SF2',
    homeTeamId: null,
    awayTeamId: null,
    homePlaceholder: 'Vencedor QF2 (Jogo 38)',
    awayPlaceholder: 'Vencedor QF4 (Jogo 40)',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-20',
    scheduledTime: '15:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
  {
    id: 'final-1',
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'final',
    roundLabel: 'Grande Final — Jogo 49',
    bracketSlot: 'F1',
    homeTeamId: null,
    awayTeamId: null,
    homePlaceholder: 'Vencedor SF1 (Jogo 41)',
    awayPlaceholder: 'Vencedor SF2 (Jogo 42)',
    homeScore: null,
    awayScore: null,
    scheduledDate: '2026-12-27',
    scheduledTime: '10:00',
    venue: 'Estádio Mangueirão',
    status: 'scheduled',
    events: [],
    updatedAt: CREATED_AT,
  },
]

const firstPhaseMatches: Match[] = FIRST_PHASE_RAW.map(
  ([homeId, homeScore, awayId, awayScore, groupId, scheduledDate, scheduledTime, venue], idx) => ({
    id: `fp-${idx + 1}-${homeId}-${awayId}`,
    championshipId: BOLETIM_16_CHAMPIONSHIP_ID,
    stage: 'group_stage',
    groupId,
    roundLabel: '1ª Fase',
    homeTeamId: homeId,
    awayTeamId: awayId,
    homeScore,
    awayScore,
    scheduledDate,
    scheduledTime,
    venue: venue ?? 'Estádio Mangueirão',
    status: 'finished',
    events: [],
    notes: 'Resultado oficial — Tabela Oficial & Boletim 16 (09/12/2026)',
    updatedAt: CREATED_AT,
  }),
)

export function createBoletim16Dataset(): ChampionshipDataset {
  return structuredClone({
    championship,
    teams,
    athletes,
    matches: [...knockoutMatches, ...firstPhaseMatches],
  })
}

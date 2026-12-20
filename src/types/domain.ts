export type ChampionshipStatus = 'draft' | 'group_stage' | 'knockout' | 'finished'

export type MatchStage =
  | 'group_stage'
  | 'quarter_final'
  | 'semi_final'
  | 'final'
  | 'third_place'

export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed'

export type MemberRole = 'athlete' | 'staff'

export type RegistrationSource =
  | 'boletim_16'
  | 'official_roster'
  | 'pre_tournament'
  | 'mid_tournament'
  | 'match_scoresheet'

export type MatchEventType = 'goal' | 'own_goal' | 'yellow_card' | 'red_card'

export interface GroupConfig {
  id: string
  name: string
  teamIds: string[]
  qualifiersCount: number
  eliminatedCount: number
}

export interface OfficialStandingRow {
  teamId: string
  played: number
  points: number
  wins: number
  draws: number
  losses: number
  goalDiff: number
  goalsFor: number
  goalsAgainst: number
  redCards: number
  yellowCards: number
}

export type KnockoutStartStage = 'auto' | 'quarter_final' | 'semi_final' | 'final'

export interface ChampionshipRules {
  pointsWin: number
  pointsDraw: number
  pointsLoss: number
  yellowCardSuspensionLimit: number
  redCardSuspensionGames: number
  qualifiersPerGroupDefault: number
  bestThirdPlaceQualifiers?: number
  knockoutStartStage?: KnockoutStartStage
}

export interface RegulationArticle {
  number: string
  title?: string
  body: string
}

export interface ChampionshipRegulation {
  title: string
  approvedDate?: string
  updatedLabel?: string
  summary?: string
  articles: RegulationArticle[]
  notices: string[]
  disciplineSummary?: string
}

export interface ChampionshipBrandColors {
  primary: string
  secondary: string
  accent: string
}

export interface Championship {
  id: string
  name: string
  shortName: string
  city: string
  season: string
  realization: string
  organizer: string
  contactPhone: string
  instagramHandle: string
  logoUrl?: string
  brandColors?: ChampionshipBrandColors
  bulletinLabel?: string
  bulletinDate?: string
  status: ChampionshipStatus
  rules: ChampionshipRules
  groups: GroupConfig[]
  standingsMode: 'official_bulletin' | 'computed'
  officialStandings?: Record<string, OfficialStandingRow[]>
  regulation?: ChampionshipRegulation
  baselineOwnGoals: number
  createdAt: string
  updatedAt: string
}

export interface Team {
  id: string
  championshipId: string
  groupId: string
  name: string
  shortName: string
  primaryColor: string
  accentColor: string
  logoUrl?: string
}

export interface BaselineCardEntry {
  id: string
  date: string
  served?: boolean
  servedDate?: string
  notes?: string
}

export interface ActiveSuspension {
  id: string
  reason: string
  gamesTotal: number
  gamesRemaining: number
  sourceDate?: string
  active: boolean
}

export interface Athlete {
  id: string
  championshipId: string
  teamId: string
  name: string
  role: MemberRole
  shirtNumber?: number
  position?: string
  birthYear?: number
  documentNote?: string
  eligibilityNote?: string
  staffTitle?: string
  registrationSource: RegistrationSource
  registeredAt: string
  baselineGoals: number
  baselineYellowCards: BaselineCardEntry[]
  baselineRedCards: BaselineCardEntry[]
  suspensions: ActiveSuspension[]
}

export interface MatchEvent {
  id: string
  type: MatchEventType
  teamId: string
  athleteId?: string
  athleteName: string
  minute?: number
  notes?: string
  createdAt: string
}

export interface MatchPhoto {
  id: string
  url: string
  caption?: string
  credit?: string
  createdAt: string
}

export interface GalleryPhoto {
  id: string
  championshipId: string
  roundKey: string
  roundLabel: string
  stage?: MatchStage | 'general'
  matchId?: string
  matchLabel?: string
  url: string
  caption?: string
  credit?: string
  createdAt: string
}

export interface Match {
  id: string
  championshipId: string
  stage: MatchStage
  groupId?: string
  roundLabel: string
  bracketSlot?: 'QF1' | 'QF2' | 'QF3' | 'QF4' | 'SF1' | 'SF2' | 'F1' | 'TP1'
  homeTeamId: string | null
  awayTeamId: string | null
  homePlaceholder?: string
  awayPlaceholder?: string
  homeScore: number | null
  awayScore: number | null
  homePenalties?: number | null
  awayPenalties?: number | null
  scheduledDate: string | null
  scheduledTime: string | null
  venue: string
  status: MatchStatus
  events: MatchEvent[]
  photos?: MatchPhoto[]
  notes?: string
  updatedAt: string
}

export interface ChampionshipDataset {
  championship: Championship
  teams: Team[]
  athletes: Athlete[]
  matches: Match[]
}

export interface ComputedStandingRow extends OfficialStandingRow {
  team: Team
  position: number
  qualified: boolean
  qualifiedAs?: 'direct' | 'best_third' | null
}

export interface BestThirdRow extends ComputedStandingRow {
  groupId: string
  groupName: string
  thirdRank: number
  advancesAsBestThird: boolean
}

export interface ComputedScorerRow {
  athlete: Athlete
  team: Team
  goals: number
}

export interface ComputedDisciplineRow {
  athlete: Athlete
  team: Team
  yellowCards: BaselineCardEntry[]
  redCards: BaselineCardEntry[]
  activeYellowCount: number
  totalYellowCount: number
  totalRedCount: number
  isSuspended: boolean
  isPendingSuspension: boolean // 2 active yellow cards (pendurado)
  activeSuspensions: ActiveSuspension[]
}

export interface CreateChampionshipInput {
  name: string
  shortName: string
  city: string
  season: string
  realization: string
  organizer: string
  contactPhone: string
  logoUrl?: string
  brandColors?: ChampionshipBrandColors
  bestThirdPlaceQualifiers?: number
  knockoutStartStage?: KnockoutStartStage
  groups: Array<{
    name: string
    qualifiersCount: number
    teams: Array<{
      name: string
      shortName?: string
      logoUrl?: string
      initialAthletes?: Array<{ name: string; shirtNumber?: number; position?: string }>
    }>
  }>
}

export interface CreateAthleteInput {
  championshipId: string
  teamId: string
  name: string
  role?: MemberRole
  shirtNumber?: number
  position?: string
  staffTitle?: string
  registrationSource: RegistrationSource
}

export interface SaveScoresheetPayload {
  homeScore: number
  awayScore: number
  homePenalties?: number | null
  awayPenalties?: number | null
  status: MatchStatus
  events: MatchEvent[]
  notes?: string
}

export interface UpdateMatchInput {
  roundLabel?: string
  bracketSlot?: Match['bracketSlot']
  homeTeamId?: string | null
  awayTeamId?: string | null
  scheduledDate?: string | null
  scheduledTime?: string | null
  venue?: string
  status?: MatchStatus
  homeScore?: number | null
  awayScore?: number | null
  homePenalties?: number | null
  awayPenalties?: number | null
  notes?: string
}

export interface FirebaseConnectionInfo {
  configured: boolean
  projectId: string | null
  mode: 'firestore' | 'local_offline'
  authStatus: 'unconfigured' | 'anonymous_or_guest' | 'signed_in'
  lastSyncAt: string | null
  lastError: string | null
}

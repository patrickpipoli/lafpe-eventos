import type {
  ActiveSuspension,
  Athlete,
  ChampionshipDataset,
  Match,
  MatchEvent,
} from '../types/domain'
import { normalizePersonName } from '../utils/rosterMerge'

export const CAJATI_CHAMPIONSHIP_ID = 'camp-mxopi6ch-aojrm'
export const CAJATI_DEFAULT_LOGO_URL = '/cajati-brasao.png'
export const CAJATI_DEFAULT_BRAND_COLORS = {
  primary: '#0F3D8A',
  secondary: '#0B5D36',
  accent: '#F5B700',
} as const
const CAJATI_BOLETIM_DATE = '2026-12-14'
const CAJATI_BOLETIM_LABEL = 'Boletim 02 — Copa Cinquentão'
const CAJATI_SYNC_TS = '2026-12-15T12:00:00.000Z'

interface RawCajatiMember {
  name: string
  role?: 'athlete' | 'staff'
  position?: string
  birthYear?: number
  eligibilityNote?: string
  documentNote?: string
  staffTitle?: string
  suspensions?: ActiveSuspension[]
}

function slugId(teamKey: string, name: string): string {
  const norm = normalizePersonName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  return `caj-${teamKey}-${norm}`
}

function parseLine(
  raw: string,
  extra?: Partial<RawCajatiMember>,
): RawCajatiMember {
  // Format: "NOME - 1976 - ELEITOR EM CIDADE" (accepts -, –, —)
  const cleaned = raw.trim().replace(/\s+/g, ' ')
  const parts = cleaned.split(/\s+[-–—]\s+/)
  let name = parts[0]?.trim() ?? cleaned
  let birthYear: number | undefined
  let eligibilityNote: string | undefined
  let documentNote: string | undefined

  if (parts.length >= 2) {
    const yearMatch = parts[1].match(/\b(19\d{2}|20\d{2})\b/)
    if (yearMatch) {
      birthYear = Number.parseInt(yearMatch[1], 10)
      const restOfPart1 = parts[1].replace(yearMatch[0], '').trim()
      if (restOfPart1) {
        eligibilityNote = restOfPart1
      }
    }
    if (parts[2]) {
      const note = parts.slice(2).join(' - ').trim()
      if (/FALTA/i.test(note)) {
        documentNote = note
      } else {
        eligibilityNote = note
      }
    }
  } else {
    // Handle edge cases like "GILMAR ASSUNÇÃO 73 - ELEITOR EM REGISTRO" or "JOBSSON ... – 1980 ELEITOR EM CAJATI"
    const m = cleaned.match(/^(.+?)\s+(\d{2,4})\s+[-–—]?\s*(.+)$/)
    if (m) {
      name = m[1].trim()
      const yr = Number.parseInt(m[2], 10)
      birthYear = yr < 100 ? 1900 + yr : yr
      eligibilityNote = m[3].trim()
    }
  }

  // Fix known OCR/Excel typo
  name = name.replace(/MARIAN0\b/g, 'MARIANO')

  return {
    name: name.toUpperCase(),
    role: extra?.role ?? 'athlete',
    position: extra?.position,
    birthYear: extra?.birthYear ?? birthYear,
    eligibilityNote: extra?.eligibilityNote ?? eligibilityNote,
    documentNote: extra?.documentNote ?? documentNote,
    staffTitle: extra?.staffTitle,
    suspensions: extra?.suspensions,
  }
}

export interface CajatiTeamRosterSpec {
  teamKey: string
  firestoreTeamId: string
  logoUrl: string
  aliases: string[]
  members: RawCajatiMember[]
}

export const CAJATI_ROSTERS_2026: CajatiTeamRosterSpec[] = [
  {
    teamKey: 'viracopo',
    firestoreTeamId: 'team-mxopi6ch-w79zk',
    logoUrl: '/logos/cajati/vira-copo.png',
    aliases: ['VIRA COPO', 'VIRACOPO'],
    members: [
      parseLine('ANTONIO OLIMPIO DE OLIVEIRA - 1978 - ELEITOR EM REGISTRO'),
      parseLine('ALDO DOS SANTOS GONÇALVES - 1977 - ELEITOR EM REGISTRO'),
      parseLine('ALEX FELIPE NERY - 1975 - ELEITOR EM ITARIRI'),
      parseLine('ANDERSON DE RAMOS - 1977 - ELEITOR EM SETE BARRAS'),
      parseLine('ANTONIO LEANDRO DA SILVA - 1970 - ELEITOR EM REGISTRO'),
      parseLine('CLAYTON ALVES PEREIRA DE LIMA - 1973 - ELEITOR EM REGISTRO'),
      parseLine('CLODOALDO ALVES - 1976 - ELEITOR EM CANANÉIA'),
      parseLine('FERNANDO DE LIRA REIS - 1975 - ELEITOR EM REGISTRO'),
      parseLine('JOSÉ ADEMAR HERMENEGILDO FILHO - 1977 - ELEITOR EM CANANÉIA'),
      parseLine('JUCINEI CARLOS NUNES - 1977 - ELEITOR EM SETE BARRAS'),
      parseLine('LEO NILSON DE SOUZA - 1975 - ELEITOR EM REGISTRO'),
      parseLine('MARCELO LISBOA - 1974 - ELEITOR EM CANANÉIA'),
      parseLine('ROMUALDO PEREIRA ALVES FILHO - 1977 - ELEITOR EM REGISTRO'),
      parseLine('SÉRGIO RICARDO DOS SANTOS - 1974 - ELEITOR EM JACUPIRANGA'),
      parseLine('WANDER FERREIRA PINTO - 1974 - ELEITOR EM REGISTRO'),
      parseLine('WILLIAN ALEXANDRE KANEKO DE OLIVEIRA - 1997 - ELEITOR EM REGISTRO'),
      { name: 'MÁRCIO RODRIGO MOREIRA', role: 'staff', staffTitle: 'Técnico' },
      { name: 'DANIEL LOECÁDIO MUNIZ', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'vila',
    firestoreTeamId: 'team-mxopi6ch-t9w5b',
    logoUrl: '/logos/cajati/vila.png',
    aliases: ['VILA'],
    members: [
      parseLine('JOSIEL PEDROZO DE ARRUDA - 1978 - FALTA TÍTULO DE ELEITOR'),
      parseLine('DINO APARECIDO DOS SANTOS - 1977 - ELEITOR EM BARRA DO TURVO'),
      parseLine('ADENIR DA CUNHA RIBEIRO – 1966 – ELEITOR EM CAJATI'),
      parseLine('ADMILSON RIBEIRO DA SILVA – 1971 – ELEITOR EM CAJATI'),
      parseLine('AILSON DA SILVA DANIEL – 1971 – ELEITOR EM CAJATI'),
      parseLine('ANGELO RODRIGUES DA SILVA – 1975 – ELEITOR EM CAJATI'),
      parseLine('CLAUDINEI MARTINS CHAVES - 1974 - FALTA TÍTULO DE ELEITOR'),
      parseLine('EDIVALDO PEREIRA DA SILVA - 1976 - ELEITOR EM CAJATI'),
      parseLine('EURICO CAMARGO DA MOTA – 1970 – ELEITOR EM CAJATI'),
      parseLine('EVANDRO APARECIDO CAETANO – 1973 – ELEITOR EM CAJATI'),
      parseLine('GENIVAL GONÇALVES LIMA – 1970 – ELEITOR EM CAJATI'),
      parseLine('GINALDO FELIZARDO DUARTE – 1970 – ELEITOR EM CAJATI'),
      parseLine('JACOB PEDROZO DE ARRUDA – 1976 – ELEITOR EM CAJATI'),
      parseLine('JOSÉ ADILSON GUIMARÃES – 1969 – ELEITOR EM CAJATI'),
      parseLine('JOÃO BATISTA DOS SANTOS – 1972 – ELEITOR EM CAJATI'),
      parseLine('JOÃO MARCOS PASSOS GERMANO – 1968 – ELEITOR EM CAJATI'),
      parseLine('JOSÉ FRANCISCO DA SILVA – 1973 – ELEITOR EM CAJATI'),
      parseLine('JOSÉ OSMAR PEREIRA – 1966 – ELEITOR EM CAJATI'),
      parseLine('JOSÉ ROBERTO DE MORAES – 1977 – ELEITOR EM CAJATI'),
      parseLine('LAURO MANDIRA FILHO – 1974 – ELEITOR EM CAJATI'),
      parseLine('LEONEL DE MORAIS - 1969 - ELEITOR EM CAJATI'),
      parseLine('LEONEL ROSA FERREIRA - 1972 - ELEITOR EM CAJATI'),
      parseLine('LUIZ KAZUO ADAT – 1974 – ELEITOR EM CAJATI'),
      parseLine('MARCIO CEO DA SILVA - 1975 - ELEITOR EM CAJATI'),
      parseLine('ODIMAR JOSÉ RODRIGUES – 1968 – ELEITOR EM CAJATI'),
      parseLine('PAULO ALVES DIAS - 1976 - ELEITOR EM CAJATI'),
      parseLine('VALCIR ANTONIO DE OLIVEIRA – 1976 – ELEITOR EM CAJATI'),
      parseLine('VANDERLEI RODRIGUES FURTADO – 1971 – ELEITOR EM CAJATI'),
      { name: 'JESIEL ALMEIDA DE OLIVEIRA', role: 'staff', staffTitle: 'Técnico' },
      { name: 'CARLOS EDUARDO BRZEZOWSKI NAVARRO', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'primos',
    firestoreTeamId: 'team-mxopi6ch-tlprd',
    logoUrl: '/logos/cajati/primos.png',
    aliases: ["PRIMO'S", 'PRIMO’S', 'PRIMOS'],
    members: [
      parseLine('MÁRCIO ANDREY DIAS CARNEIRO – 1978 – ELEITOR EM REGISTRO', { position: 'Goleiro' }),
      parseLine('MARCELO DOS SANTOS CARVALHO - 1979 - ELEITOR EM REGISTRO', { position: 'Goleiro' }),
      parseLine('LAURIANO ELIAS KALID – 1978 – ELEITOR EM REGISTRO'),
      parseLine('SALVADOR DE JESUS FERREIRA - 1978 - ELEITOR EM REGISTRO'),
      parseLine('CARLOS ADORNO SHIMABUKURO JUNIOR – 1971 – ELEITOR EM REGISTRO'),
      parseLine('CHRISTIAN CORREA DE JESUS – 1975 – ELEITOR EM JUQUIÁ'),
      parseLine('CLAUDOMIRO SILVA TRUDES – 1973 – ELEITOR EM IGUAPE'),
      parseLine('DEIVIS FORMES – 1976 – ELEITOR EM REGISTRO'),
      parseLine('EDER LÁZARO FRANCISCO SANTANA – 1976 – ELEITOR EM REGISTRO'),
      parseLine('EDNEI MARTINS DE MORAES – 1973 – ELEITOR EM ELDORADO'),
      parseLine('GENIVALDO FRANCISCO NUNES – 1972 – ELEITOR EM SETE BARRAS'),
      parseLine('GIULIANO MORAES DO CARMO – 1976 - JACUPIRANGA'),
      parseLine('JARLI RIBEIRO – 1969 – ELEITOR EM CAJATI'),
      parseLine('JEAN MIGUEL FERREIRA BATISTA – 1973 – ELEITOR EM REGISTRO'),
      parseLine('JEFERSON CARLOS VIEIRA – 1977 – ELEITOR EM REGISTRO'),
      parseLine('JOACIR DONISETE THIBES – 1972 – ELEITOR EM REGISTRO'),
      parseLine('JORGE DIRENE NAKID – 1970 – ELEITOR EM SETE BARRAS'),
      parseLine('JOSÉ LUIS TAMEKICHI OSAWA – 1976 – ELEITOR EM REGISTRO'),
      parseLine('ERASMO SOUZA LINO - 1977 - ELEITOR EM REGISTRO'),
      parseLine('MARCO ALENCAR PENICHE - 1972 - ELEITOR EM REGISTRO'),
      parseLine('MAURISFRAN SANTOS DO NASCIMENTO – 1974 – ELEITOR EM ILHA COMPRIDA'),
      parseLine('MOACIR HOLOVATI – 1972 – ELEITOR EM REGISTRO'),
      parseLine('REGINALDO BATISTA RODRIGUES – 1975 – ELEITOR EM IGUAPE'),
      parseLine('RICARDO CORREA MARIANO – 1977 – ELEITOR EM REGISTRO'),
      parseLine('ROGÉRIO BRUNO CABRAL - 1974 - ELEITOR EM REGISTRO'),
      parseLine('PEDRO LUIS DA COSTA - 1973 - ELEITOR EM REGISTRO'),
      parseLine('SIDNEI NUNES DOS SANTOS - 1976 - ELEITOR EM REGISTRO'),
      parseLine('SILVIO LUIZ COSTA - 1968 - ELEITOR EM REGISTRO'),
      parseLine('LUCIANO MARCELINO DE MORAIS - 1975 - ELEITOR EM REGISTRO'),
      { name: 'MÁRCIO ANTONIO PENICHE', role: 'staff', staffTitle: 'Técnico' },
      { name: 'ADEMIR JOSÉ DA SILVA', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'SÉRGIO SUEJIRO OBINATA', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'lossquecidos',
    firestoreTeamId: 'team-mxopi6ch-sh3c9',
    logoUrl: '/logos/cajati/los-squecidos.png',
    aliases: ['LOS SQUECIDOS'],
    members: [
      parseLine('OSÉIAS ALVES PACHECO - 1979 - ELEITOR EM ELDORADO', { position: 'Goleiro' }),
      parseLine('DANY WILLIAN LOPES CORREA - 1978 - ELEITOR EM ELDORADO'),
      parseLine('JOSÉ ROBERTO PEDROSO - 1978 - ELEITOR EM ELDORADO'),
      parseLine('BENEDITO CLARO DA COSTA - 1974 - ELEITOR EM ELDORADO'),
      parseLine('CARLOS GONÇALVES DOS SANTOS - 1970 - ELEITOR EM ELDORADO'),
      parseLine('CELSO DE ALMEIDA MENDES - 1970 - ELEITOR EM ELDORADO'),
      parseLine('CRISTIANO BELO DOS REIS - 1975 - ELEITOR EM CAJATI'),
      parseLine('EDELINO JESUS DA SILVA - 1969 - ELEITOR EM ELDORADO'),
      parseLine('EDSON MIGUEL - 1972 - ELEITOR EM JACUPIRANGA'),
      parseLine('GILMAR MACHADO - 1974 - ELEITOR EM ELDORADO'),
      parseLine('ISAU INOCENCIO DOS SANTOS - 1974 - ELEITOR EM ELDORADO'),
      parseLine('JOÃO BATISTA VIANA - 1970 - ELEITOR EM ELDORADO'),
      parseLine('JOÃO BIANOR DE SOUZA FILHO - 1976 - ELEITOR EM ELDORADO'),
      parseLine('JOSÉ ANTONIO LAMEU - 1972 - ELEITOR EM ELDORADO'),
      parseLine('JOSÉ DA GUIA RODRIGUES MORATO - 1975 - ELEITOR EM ELDORADO'),
      { name: 'JOSÉ ROBERTO ROCHA', role: 'athlete', eligibilityNote: 'ELEITOR EM ELDORADO' },
      parseLine('MAURO ALEXANDRE ROCHA - 1972 - ELEITOR EM ELDORADO'),
      parseLine('MOISÉS ELIAS DOS PASSOS - 1974 - ELEITOR EM ELDORADO'),
      parseLine('OSCAR MARTINS DE OLIVEIRA FILHO - 1969 - ELEITOR EM ELDORADO'),
      parseLine('REGINALDO DE JESUS PEREIRA - 1977 - ELEITOR EM ELDORADO'),
      parseLine('REGINALDO ROBERTO RODRIGUES - 1976 - ELEITOR EM ELDORADO'),
      parseLine('SEBASTIÃO ELENO CAMARGO - 1971 - ELEITOR EM ELDORADO'),
      parseLine('SETEMBRINO DA GUIA MARINHO - 1971 - ELEITOR EM ELDORADO'),
      parseLine('SIDNEI CARLOS GOMES - 1975 - ELEITOR EM ELDORADO'),
      parseLine('SILVIO SALES DE SOUZA - 1973 - ELEITOR EM ELDORADO'),
      parseLine('VALTER NEVES - 1977 - ELEITOR EM ELDORADO'),
      parseLine('VANDERLEI DE ALMEIDA - 1974 - ELEITOR EM ELDORADO'),
      { name: 'MARCOS VINICIUS RIBEIRO', role: 'staff', staffTitle: 'Técnico' },
      { name: 'ANTONIO ASSIS DE OLIVEIRA', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'pariquera',
    firestoreTeamId: 'team-mxopi6ch-y8sxo',
    logoUrl: '/logos/cajati/pariquera-acu.png',
    aliases: ['PARIQUERA-AÇU', 'PARIQUERA ACU'],
    members: [
      parseLine('DANIEL VITAL ROCHA - 1978 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('ROMUALDO JOSÉ CARVALHO - 1978 - ELEITOR EM CANANÉIA'),
      parseLine('ADIEL PINTO - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('ADILSON FLÓRIDO MARTINS - 1972 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('CARLOS ALBERTO FERNANDES - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('DOUGLAS MARTINS SANTANA - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('FERNANDO ROSA RAMOS - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('GILBERTO RIBEIRO LOPES - 1977 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('JOÃO MANOEL RODRIGUES DE FREITAS - 1972 - ELEITOR EM CAJATI'),
      parseLine('JUAREZ CRISTINO DOS SANTOS - 1977 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('LOSEVALDO DOS SANTOS - 1971 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('MÁRCIO JOSÉ DE MENDONÇA - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('MARCOS APARECIDO PEREIRA - 1972 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('PAULO SÉRGIO FERREIRA DA SILVA - 1977 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('RONILDO DA SILVA BITTENCOURT - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('OZIEL PINTO - 1973 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('SEVERINO CARLOS GOMES DOS SANTOS - 1975 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('SIDNEI CRISTINO DOS SANTOS - 1969 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('SIDNEI LIMA DA SILVA - 1967 - ELEITOR EM JACUPIRANGA'),
      parseLine('SILAS RODRIGUES - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      parseLine('WAGNER RIBEIRO TEIXEIRA - 1976 - ELEITOR EM PARIQUERA-AÇU'),
      { name: 'BRUNO MARIANO DOS SANTOS', role: 'staff', staffTitle: 'Técnico' },
      { name: 'JESUS JULIANO FERMINO', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'LUCAS ARIEL DA SILVA LISBOA', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'juventude',
    firestoreTeamId: 'team-mxopi6ch-x3pji',
    logoUrl: '/logos/cajati/juventude.png',
    aliases: ['JUVENTUDE'],
    members: [
      parseLine('EUDES BATISTA – 1978 – ELEITOR EM CAJATI', { position: 'Goleiro' }),
      parseLine('JOSENILSON MENDES – 1978 – ELEITOR EM CAJATI'),
      parseLine('LEVELINO MIGUEL DE ALCANTARA - 1978 - ELEITOR EM CAJATI'),
      parseLine('AMILTON PEREIRA XAVIER – 1974 – ELEITOR EM CAJATI'),
      parseLine('BENILDO MONTEIRO MARTINS – 1975 – ELEITOR EM IGUAPE'),
      parseLine('CÉSAR AUGUSTO DE JESUS PEREIRA – 1972 – ELEITOR EM IGUAPE'),
      parseLine('CICERO DOS SANTOS – 1970 – ELEITOR EM CAJATI'),
      parseLine('CLAYTON BACCIN – 1965 – ELEITOR EM CAJATI', { staffTitle: 'Técnico' }),
      parseLine('DOMINGOS APARECIDO MACEDO – 1976 – ELEITOR EM CAJATI'),
      parseLine('EDUARDO RODRIGUES CHAVES – 1977 – ELEITOR EM CAJATI'),
      parseLine('ELIEU DE ANDRADE – 1973 – ELEITOR EM CAJATI'),
      parseLine('ERALDO BATISTA – 1976 – ELEITOR EM CAJATI'),
      parseLine('JOCENIR JOSÉ HOFFMANN – 1977 – ELEITOR EM CAJATI'),
      parseLine('JOEL PASSOS DA SILVA – 1973 – ELEITOR EM CAJATI'),
      parseLine('JORGE CELSO DA SILVA – 1975 – ELEITOR EM CAJATI'),
      parseLine('JOSÉ LUIS MACHADO – 1970 – ELEITOR EM IGUAPE'),
      parseLine('LUIZ CARLOS DA CRUZ RODRIGUES – 1972 – ELEITOR EM CAJATI', { staffTitle: 'Auxiliar' }),
      parseLine('MARCOS ROBERTO RAMOS - 1971 - ELEITOR EM CAJATI'),
      parseLine('MARCOS RODRIGUES – 1968 – ELEITOR EM CAJATI'),
      parseLine('MAURICIO RIPARI JUNIOR - 1976 - ELEITOR EM IGUAPE'),
      parseLine('RENATO RODRIGUES DOS SANTOS FILHO – 1971 – ELEITOR EM CAJATI'),
      parseLine('RENATO MANDIRA – 1967 – ELEITOR EM CANANÉIA'),
      parseLine('RILDO GUEDES DE AGUIAR – 1977 – ELEITOR EM IGUAPE'),
      parseLine('RIVAIR FERREIRA CHAGAS – 1976 – ELEITOR EM JACUPIRANGA'),
      parseLine('RONALDO GOMES DOMINGUES – 1975 – ELEITOR EM CAJATI', { staffTitle: 'Substituto' }),
      parseLine('VALDINEI SOARES GUIMARÃES – 1972 – ELEITOR EM CAJATI'),
      parseLine('VANDERLEI MOREIRA – 1966 – ELEITOR EM CAJATI', { staffTitle: 'Substituto' }),
      parseLine('VANILDO VIEIRA COSTA – 1971 – ELEITOR EM CAJATI'),
      parseLine('CARLOS ANDRÉ DOS SANTOS - 1975 - ELEITOR EM JUQUIÁ'),
      { name: 'SÁVIO DIAS DE ALMEIDA', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'jacupiranga',
    firestoreTeamId: 'team-mxopi6ch-i9nkp',
    logoUrl: '/logos/cajati/jacupiranga.png',
    aliases: ['JACUPIRANGA'],
    members: [
      parseLine('VALDECI ANTUNES DE OLIVEIRA – 1978 – ELEITOR EM JACUPIRANGA', { position: 'Goleiro' }),
      parseLine('ANDERSON MENDES – 1978 – ELEITOR EM JACUPIRANGA'),
      parseLine('SIDNEI GALDINO - 1978 - ELEITOR EM REGISTRO'),
      parseLine('ADENALDO BARBOSA DA SILVA – 1971 – ELEITOR EM JACUPIRANGA'),
      parseLine('ALBERICO PAULO BARBOSA – 1972 – ELEITOR EM JACUPIRANGA'),
      parseLine('EDENILSON DE LARA ELIAS – 1976 – ELEITOR EM REGISTRO'),
      parseLine('ELIAS BARBOSA DE OLIVEIRA – 1974 – ELEITOR EM JACUPIRANGA'),
      parseLine('ELISEU DE JESUS ILZUCK – 1977 – ELEITOR EM JACUPIRANGA'),
      parseLine('ELVIS RIBEIRO – 1974 – ELEITOR EM REGISTRO'),
      parseLine('FÁBIO ROBERTO DE MAGALHÃES – 1972 – ELEITOR EM JACUPIRANGA'),
      parseLine('GIVANILDO PINTO SOARES – 1976 – ELEITOR EM REGISTRO'),
      parseLine('JOSÉ AUGUSTO DOS SANTOS – 1977 – ELEITOR EM CANANÉIA'),
      parseLine('JOSÉ CARLOS DE OLIVEIRA – 1972 – ELEITOR EM REGISTRO'),
      parseLine('JOSÉ ROBERTO DA SILVA – 1973 – ELEITOR EM MIRACATU'),
      parseLine('LUCIANO PEREIRA – 1974 – ELEITOR EM JACUPIRANGA'),
      parseLine('MARCO ANTONIO CARRAVIERI OLIVA – 1970 – ELEITOR EM IGUAPE'),
      parseLine('PAULO ROBERTO SANTANA – 1973 – ELEITOR EM JACUPIRANGA'),
      parseLine('PETERSON PEREIRA PINTO – 1974 – ELEITOR EM JACUPIRANGA'),
      parseLine('RANYERI ALVES FERNANDES – 1977 – ELEITOR EM CANANÉIA'),
      parseLine('RILDO DA SILVA – 1969 – ELEITOR EM REGISTRO'),
      parseLine('RODRIGO DIAS DE OLIVEIRA – 1977 – ELEITOR EM JACUPIRANGA'),
      parseLine('ROGÉRIO VITÓRIA – 1976 – ELEITOR EM REGISTRO'),
      parseLine('UILSON PONTES PEREIRA – 1976 – ELEITOR EM JACUPIRANGA'),
      parseLine('VALTER PINTO SOARES – 1971 – ELEITOR EM JACUPIRANGA'),
      parseLine('VALDERES RAIMUNDO CARDOSO – 1971 – ELEITOR EM REGISTRO'),
      { name: 'ELIO FACHINI JUNIOR', role: 'staff', staffTitle: 'Técnico' },
      { name: 'VANDERLEI LOURENÇO DE OLIVEIRA SALVADOR', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'FRANCISCO ASSIS DE MAGALHÃES', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'cananeia',
    firestoreTeamId: 'team-mxopi6ch-cok8t',
    logoUrl: '/logos/cajati/cananeia.png',
    aliases: ['CANANÉIA', 'CANANEIA'],
    members: [
      parseLine('VALTER BARRETO - 1978 - ELEITOR EM CANANÉIA', { position: 'Goleiro' }),
      parseLine('CLODONIL APARECIDO DE CAMPOS - 1978 - ELEITOR EM CANANÉIA'),
      parseLine('ZENILDO PAULA - 1978 - ELEITOR EM CANANÉIA'),
      parseLine('ANDRÉ RICARDO CALAZÃES - 1974 - ELEITOR EM CANANÉIA'),
      parseLine('AMAURI DE CASTRO - 1977 - ELEITOR EM CANANÉIA'),
      parseLine('ANTONIO EDSON MATHEUS - 1977 - ELEITOR EM CANANÉIA'),
      parseLine('ANTUNES SCHARMAN - 1976 - ELEITOR EM CANANÉIA'),
      parseLine('CLAUDINEI CUBAS - 1973 - ELEITOR EM CANANÉIA'),
      parseLine('CLAYTON DE ARAÚJO - 1974 - ELEITOR EM CANANÉIA'),
      parseLine('EDISON ANTONIO RAMOS RANGEL - 1975 - ELEITOR EM CANANÉIA'),
      parseLine('JOSÉ CARLOS DAS DORES - 1976 - ELEITOR EM CANANÉIA'),
      parseLine('LAERTE APARECIDO XAVIER - 1976 - ELEITOR EM CANANÉIA'),
      parseLine('LUIZ ANTONIO XAVIER - 1977 - ELEITOR EM CANANÉIA'),
      parseLine('LUIZ GONZAGA RANGEL - 1975 - ELEITOR EM CANANÉIA'),
      parseLine('MARCELO DE ARAÚJO - 1973 - ELEITOR EM CANANÉIA'),
      parseLine('MAURICI PÉRSIO PEREIRA - 1972 - ELEITOR EM CANANÉIA'),
      parseLine('RAFAEL DE GOES - 1976 - ELEITOR EM CANANÉIA'),
      parseLine('RUBENS LAFAETE BARBOSA - 1975 - ELEITOR EM CANANÉIA'),
      parseLine('VILSON LUIZ DA CUNHA - 1977 - ELEITOR EM CANANÉIA'),
      parseLine('MARCOS SÉRGIO DE OLIVEIRA BASICO - 1975 - ELEITOR EM CANANÉIA'),
      parseLine('DONIZETE JOAQUIM DE MELO - 1975 - ELEITOR EM CANANÉIA'),
      { name: 'WAGNER BARRETO', role: 'staff', staffTitle: 'Técnico' },
      { name: 'ANDERSON RICARDO MARTINS MORAES', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'OSMANIL FERMINO', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: 'cajati',
    firestoreTeamId: 'team-mxopi6ch-6ms9x',
    logoUrl: '/logos/cajati/cajati.png',
    aliases: ['CAJATI'],
    members: [
      parseLine('JOBSSON FERREIRA DE CHRISTO – 1980 ELEITOR EM CAJATI', { position: 'Goleiro' }),
      parseLine('MAURICIO LEANDRO DA SILVA – 1978 – ELEITOR EM REGISTRO'),
      parseLine('AGUINALDO MOREIRA - 1966 - ELEITOR EM CAJATI'),
      parseLine('CLAUDIO LEANDRO FAGUNDES LOPES – 1975 – ELEITOR EM CAJATI'),
      parseLine('EDENILSON DE OLIVEIRA GOMES – 1971 – ELEITOR EM CAJATI'),
      parseLine('EDSON BEZERRA DA SILVA – 1974 – ELEITOR EM CAJATI'),
      parseLine('ELVIS DA COSTA - 1969 - ELEITOR EM CAJATI'),
      parseLine('EMILIO DAS NEVES – 1970 – ELEITOR EM CAJATI'),
      parseLine('GERSON DE OLIVEIRA – 1969 – ELEITOR EM PARIQUERA-AÇU'),
      parseLine('GIVANILDO RICARDO DE SOUZA – 1977 – ELEITOR EM CAJATI'),
      parseLine('HERMOGENES WANDERLEI BARBOSA – 1967 – ELEITOR EM CAJATI'),
      parseLine('INDALÉCIO JUNIOR PINTO - 1976 - ELEITOR EM CAJATI'),
      parseLine('ILSON ANTUNES – 1972 – ELEITOR EM CAJATI'),
      parseLine('ISAEL LEMOS DA CUNHA – 1969 – ELEITOR EM CAJATI'),
      parseLine('JARLEI RIBEIRO – 1969 – ELEITOR EM CAJATI'),
      parseLine('JOELMIR DAS NEVES LUNAS - 1977 - ELEITOR EM CAJATI'),
      parseLine('JOILSON JOSÉ DE MATOS ARAÚJO – 1970 – ELEITOR EM CAJATI'),
      parseLine('JOSUÉ NOVAES - 1966 - ELEITOR EM CAJATI'),
      parseLine('JULIO RICARDO DE ASSUNÇÃO TANNO – 1970 – ELEITOR EM REGISTRO'),
      parseLine('MARCELO HENRIQUE COLANGELO – 1971 – ELEITOR EM IGUAPE'),
      parseLine('MARCOS DE OLIVEIRA PINTO – 1975 – ELEITOR EM CAJATI'),
      parseLine('NASCIMENTO PEDROZO – 1976 – ELEITOR EM CAJATI'),
      parseLine('NIVALDO DE ANDRADE – 1973 – ELEITOR EM CAJATI'),
      parseLine('PAULO CÉSAR RIBEIRO – 1976 – ELEITOR EM CAJATI'),
      parseLine('ROBIS COSTA DA CONCEIÇÃO – 1974 – ELEITOR EM CAJATI'),
      parseLine('ROGÉRIO RIBEIRO – 1975 – ELEITOR EM CAJATI'),
      parseLine('SÉRGIO ORIEL NOVAES – 1976 – ELEITOR EM JACUPIRANGA'),
      parseLine('VALTER LUIZ DE OLIVEIRA MUNIZ – 1975 – ELEITOR EM CAJATI'),
      { name: 'JAISON OLIVEIRA NEVES', role: 'staff', staffTitle: 'Técnico' },
      { name: 'RONALDO PEREIRA DA SILVA', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'ALEXANDRE DE JESUS', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'PAULO CÉSAR RIBEIRO JUNIOR', role: 'staff', staffTitle: 'Substituto' },
    ],
  },
  {
    teamKey: 'brazanell',
    firestoreTeamId: 'team-mxopi6ch-xax7u',
    logoUrl: '/logos/cajati/brazanell.png',
    aliases: ['BRAZANELL'],
    members: [
      parseLine('MÁRCIO APARECIDO M. OLIVEIRA - 1979 - ELEITOR EM REGISTRO', { position: 'Goleiro' }),
      parseLine('RENATO ROCHA DA SILVA - 1980 - ELEITOR EM REGISTRO', { position: 'Goleiro' }),
      parseLine('JOSÉ CARLOS MORAES DOS SANTOS - 1978 - ELEITOR EM ILHA COMPRIDA', {
        suspensions: [
          {
            id: 'susp-brazanell-jose-carlos',
            reason: 'Suspenso 02 jogos (Ficha oficial de inscrição)',
            gamesTotal: 2,
            gamesRemaining: 2,
            sourceDate: '14/12/2026',
            active: true,
          },
        ],
      }),
      parseLine('JOSÉ VILARDO HONÓRIO - 1978 - ELEITOR EM REGISTRO'),
      parseLine('ALDAIR JOSÉ PEREIRA - 1977 - ELEITOR EM JUQUIÁ'),
      parseLine('ALUISIO ANTONIO DE SOUZA - 1974 - ELEITOR EM REGISTRO'),
      parseLine('ANDRÉ LUIZ KIKUCHE RIBEIRO - 1973 - ELEITOR EM REGISTRO'),
      parseLine('ANTONIO CARLOS MUNIZ - 1969 - ELEITOR EM REGISTRO'),
      parseLine('CARLOS ANDRÉ DOS SANTOS - 1975 - ELEITOR EM JUQUIÁ'),
      parseLine('CARLOS BENEDITO PEREIRA - 1972 - ELEITOR EM REGISTRO'),
      parseLine('CARLOS OTÁVIO DE SOUZA - 1976 - ELEITOR EM REGISTRO'),
      parseLine('CLODOALDO RUFINO SANTANA - 1976 - ELEITOR EM REGISTRO'),
      parseLine('DENILSON YOSHIO NAKAMURA - 1974 - ELEITOR EM JUQUIÁ'),
      parseLine('DENIS ALBERTO MENDES - 1977 - ELEITOR EM REGISTRO'),
      parseLine('FRANCISCO ELIDIO BURREGO - 1970 - ELEITOR EM REGISTRO'),
      parseLine('GILMAR ASSUNÇÃO 73 - ELEITOR EM REGISTRO'),
      parseLine('GILMAR DOS SANTOS DIAS - 1977 - ELEITOR EM REGISTRO'),
      parseLine('GILSON MILTON TAKESHITA - 1974 - ELEITOR EM REGISTRO'),
      parseLine('HÉLIO DE MATOS FILHO - 1973 - ELEITOR EM REGISTRO'),
      parseLine('JODIVALDO NOVAES RAMOS - 1974 - ELEITOR EM REGISTRO'),
      parseLine('JOSÉ RICARDO DOS SANTOS SOUZA - 1975 - ELEITOR EM JUQUIÁ'),
      parseLine('JUAREZ AGOSTINHO DE MOURA - 1973 - ELEITOR EM CAJATI'),
      parseLine('LUIZ CLÁDIO DE LIMA ASSUNÇÃO - 1975 - ELEITOR EM JUQUIÁ'),
      parseLine('MÁRCIO TAKESHITA DOS SANTOS - 1977 - ELEITOR EM REGISTRO'),
      parseLine('PAULO CÉSAR PEREIRA - 1971 - ELEITOR EM ELDORADO'),
      parseLine('ROBSON DE OLIVEIRA - 1972 - ELEITOR EM ILHA COMPRIDA'),
      parseLine('ROBSON ROBERTO DE OLIVEIRA - 1977 - ELEITOR EM REGISTRO'),
      parseLine('VALDEMIR PEREIRA DA SILVA - 1976 - ELEITOR EM REGISTRO'),
      { name: 'ROBERTO DE OLIVEIRA ALVES', role: 'staff', staffTitle: 'Técnico' },
      { name: 'PEDRO DE OLIVEIRA JUNIOR', role: 'staff', staffTitle: 'Auxiliar' },
      { name: 'JOÃO LUIZ MARQUES', role: 'staff', staffTitle: 'Auxiliar' },
    ],
  },
  {
    teamKey: '100compromissos',
    firestoreTeamId: 'team-mxopi6ch-g9902',
    logoUrl: '/logos/cajati/100-compromissos.png',
    aliases: ['100 COMPROMISSOS'],
    members: [
      parseLine('ALBERTINO EMANOEL GOMES DE LIMA - 1980 - ELEITOR EM JUQUIÁ', { position: 'Goleiro' }),
      parseLine('ANTONIO EDVALDO DA SILVA - 1978 - ELEITOR EM JUQUIÁ'),
      parseLine('JOSÉ EDMILSON DA SILVA - 1978 - ELEITOR EM JUQUIÁ'),
      parseLine('ADELSON RIBEIRO DE LARA – 1971 – ELEITOR EM MIRACATU'),
      parseLine('AILTON MARTINS - 1970 - ELEITOR EM JUQUIÁ'),
      parseLine('CLAUDIO HONORIO DE OLIVEIRA – 1977 – ELEITOR EM MIRACATU'),
      parseLine('EVANDRO MENDES ROSA - 1976 - ELEITOR EM JUQUIÁ'),
      parseLine('FÁBIO TOKUDA - 1975 - ELEITOR EM JUQUIÁ'),
      parseLine('FLÁVIO AVELINO DOS SANTOS – 1976 – ELEITOR EM JUQUIÁ'),
      parseLine('GILDO PONTES – 1974 – ELEITOR EM JUQUIÁ'),
      parseLine('ISAIAS DE FRANÇA MARTINS – 1972 – ELEITOR EM JUQUIÁ'),
      parseLine('JOÃO DE LIMA BATISTA – 1975 – ELEITOR EM JUQUIÁ'),
      parseLine('JORGE PAULO CABRAL DE LIMA – 1970 – ELEITOR EM JUQUIÁ'),
      parseLine('KELLY FABIANO DA SILVA - 1973 - ELEITOR EM JUQUIÁ'),
      parseLine('PAULO HENRIQUE DOS SANTOS AMANTE – 1976 – ELEITOR EM JUQUIÁ'),
      parseLine('MÁRCIO DE JESUS BENTO – 1977 – ELEITOR EM JUQUIÁ'),
      parseLine('MÁRCIO DENIS DE JESUS RIBEIRO - 1974 - ELEITOR EM JUQUIÁ'),
      parseLine('MÁRCIO PEREIRA MARTINS - 1965 - ELEITOR EM JUQUIÁ'),
      parseLine('MÁRCIO RENAULT MENEZES – 1972 – ELEITOR EM JUQUIÁ'),
      parseLine('MARCO ANTONIO PIRES DOS PASSOS - 1970 - ELEITOR EM MIRACATU'),
      parseLine('MAURICO MOREIRA - 1976 - ELEITOR EM JUQUIÁ'),
      parseLine('SILVIO MIYASHIRO DA SILVA - 1976 - ELEITOR EM JUQUIÁ'),
      { name: 'REGINALDO FRANCISCO', role: 'athlete' },
    ],
  },
  {
    teamKey: 'flordavila',
    firestoreTeamId: 'team-mxopi6ch-yxokv',
    logoUrl: '/logos/cajati/flor-da-vila.png',
    aliases: ['FLOR DA VILA', '60 FLOR DA VILA'],
    members: [
      parseLine('APARECIDO BARBOSA DE OLIVEIRA - 1961 - ELEITOR EM JACUPIRANGA'),
      parseLine('BENEDITO FAUSTINO FRANCO – 1962 – ELEITOR EM PARIQUERA-AÇU'),
      parseLine('BENEDITO GABRIEL FERREIRA – 1962 – ELEITOR EM JACUPIRANGA'),
      parseLine('EDISON LIBERATO MIRANDA – 1963 – ELEITOR EM JACUPIRANGA'),
      parseLine('FLÁVIO PEREIRA – 1965 – ELEITOR EM JACUPIRANGA'),
      parseLine('FRANCISCO JOSÉ ROCHA TORRES – 1964 – ELEITOR EM JACUPIRANGA'),
      parseLine('JAIR SILVANO QUEIROZ - 1956 - ELEITOR EM JACUPIRANGA'),
      parseLine('JOÃO BATISTA SANTANA – 1973 – ELEITOR EM PARIQUERA-AÇU'),
      parseLine('JOÃO COSTA DE ALMEIDA FILHO – 1972 – ELEITOR EM JACUPIRANGA'),
      parseLine('JOSÉ FRANCISCO DA SILVA - 1968 - ELEITOR EM JACUPIRANGA'),
      parseLine('JOSÉ MARCONDES – 1970 – ELEITOR EM JACUPIRANGA'),
      parseLine('JOSÉ NILSON DA HORA - 1960 - ELEITOR EM CAJATI'),
      parseLine('LUIZ APARECIDO RODRIGUES – 1971 – ELEITOR EM JACUPIRANGA'),
      parseLine('LUIZ YONAMINE – 1968 – ELEITOR EM JACUPIRANGA'),
      parseLine('MARCO ANTONIO DA SILVEIRA - 1970 - ELEITOR EM CAJATI'),
      parseLine('MAURO VIANA DA LUZ – 1968 – ELEITOR EM JACUPIRANGA'),
      parseLine('PAULO CLEMENTE DA SILVA - 1964 - ELEITOR EM CAJATI'),
      parseLine('ROBSON GONZALES DA SILVA – 1973 – ELEITOR EM JACUPIRANGA'),
      parseLine('SAMUEL MONTEIRO - 1960 - ELEITOR EM CAJATI'),
      parseLine('VALDIR MARCONDES – 1966 – ELEITOR EM JACUPIRANGA'),
      parseLine('WAGNER RICARDO VIEIRA - 1952 - ELEITOR EM JACUPIRANGA'),
    ],
  },
]

interface CajatiBoletimMatchSpec {
  teamAKey: string
  teamBKey: string
  scoreA: number | null
  scoreB: number | null
  status: 'finished' | 'scheduled'
  scheduledDate: string
  scheduledTime?: string | null
  venue?: string
  events: Array<{
    id: string
    type: MatchEvent['type']
    teamKey: string
    athleteName: string
  }>
}

/**
 * Boletim 02 — Copa Cinquentão — 14/12/2026:
 * Only the 4 completed 1st-stage matches + schedule update for Flor da Vila x Cananéia (19/12).
 * Orientation is matched dynamically against existing Firestore homeTeamId/awayTeamId so scores
 * are never inverted and no future matches are overwritten or duplicated.
 */
const CAJATI_BOLETIM_02_MATCHES: CajatiBoletimMatchSpec[] = [
  {
    teamAKey: 'primos',
    teamBKey: 'vila',
    scoreA: 1,
    scoreB: 0,
    status: 'finished',
    scheduledDate: '2026-12-05',
    events: [
      { id: 'caj-ev-pv-g1', type: 'goal', teamKey: 'primos', athleteName: 'GENIVALDO FRANCISCO NUNES' },
      { id: 'caj-ev-pv-ca1', type: 'yellow_card', teamKey: 'primos', athleteName: 'MARCO ALENCAR PENICHE' },
      { id: 'caj-ev-pv-ca2', type: 'yellow_card', teamKey: 'primos', athleteName: 'JORGE DIRENE NAKID' },
    ],
  },
  {
    teamAKey: '100compromissos',
    teamBKey: 'lossquecidos',
    scoreA: 1,
    scoreB: 2,
    status: 'finished',
    scheduledDate: '2026-12-05',
    events: [
      { id: 'caj-ev-cl-g1', type: 'goal', teamKey: '100compromissos', athleteName: 'MÁRCIO RENAULT MENEZES' },
      { id: 'caj-ev-cl-g2', type: 'goal', teamKey: 'lossquecidos', athleteName: 'CELSO DE ALMEIDA MENDES' },
      { id: 'caj-ev-cl-g3', type: 'goal', teamKey: 'lossquecidos', athleteName: 'EDSON MIGUEL' },
      { id: 'caj-ev-cl-ca1', type: 'yellow_card', teamKey: '100compromissos', athleteName: 'FLÁVIO AVELINO DOS SANTOS' },
      { id: 'caj-ev-cl-ca2', type: 'yellow_card', teamKey: 'lossquecidos', athleteName: 'VALTER NEVES' },
    ],
  },
  {
    teamAKey: 'cajati',
    teamBKey: 'viracopo',
    scoreA: 0,
    scoreB: 3,
    status: 'finished',
    scheduledDate: '2026-12-12',
    events: [
      { id: 'caj-ev-cv-g1', type: 'goal', teamKey: 'viracopo', athleteName: 'ANTONIO OLIMPIO DE OLIVEIRA' },
      { id: 'caj-ev-cv-g2', type: 'goal', teamKey: 'viracopo', athleteName: 'CLODOALDO ALVES' },
      { id: 'caj-ev-cv-g3', type: 'goal', teamKey: 'viracopo', athleteName: 'JOSÉ ADEMAR HERMENEGILDO FILHO' },
      { id: 'caj-ev-cv-ca1', type: 'yellow_card', teamKey: 'cajati', athleteName: 'GIVANILDO RICARDO DE SOUZA' },
      { id: 'caj-ev-cv-ca2', type: 'yellow_card', teamKey: 'cajati', athleteName: 'JOSUÉ NOVAES' },
      { id: 'caj-ev-cv-ca3', type: 'yellow_card', teamKey: 'cajati', athleteName: 'SÉRGIO ORIEL NOVAES' },
      { id: 'caj-ev-cv-ca4', type: 'yellow_card', teamKey: 'cajati', athleteName: 'VALTER LUIZ DE OLIVEIRA MUNIZ' },
      { id: 'caj-ev-cv-ca5', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'ANTONIO OLIMPIO DE OLIVEIRA' },
      { id: 'caj-ev-cv-ca6', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'ANDERSON DE RAMOS' },
      { id: 'caj-ev-cv-ca7', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'FERNANDO DE LIRA REIS' },
      { id: 'caj-ev-cv-ca8', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'JUCINEI CARLOS NUNES' },
      { id: 'caj-ev-cv-ca9', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'LEO NILSON DE SOUZA' },
      { id: 'caj-ev-cv-ca10', type: 'yellow_card', teamKey: 'viracopo', athleteName: 'WANDER FERREIRA PINTO' },
      { id: 'caj-ev-cv-cv1', type: 'red_card', teamKey: 'cajati', athleteName: 'PAULO CÉSAR RIBEIRO' },
    ],
  },
  {
    teamAKey: 'juventude',
    teamBKey: 'jacupiranga',
    scoreA: 1,
    scoreB: 2,
    status: 'finished',
    scheduledDate: '2026-12-12',
    events: [
      { id: 'caj-ev-jj-g1', type: 'goal', teamKey: 'juventude', athleteName: 'RILDO GUEDES DE AGUIAR' },
      { id: 'caj-ev-jj-g2', type: 'goal', teamKey: 'jacupiranga', athleteName: 'PETERSON PEREIRA PINTO' },
      { id: 'caj-ev-jj-g3', type: 'goal', teamKey: 'jacupiranga', athleteName: 'SIDNEI GALDINO' },
      { id: 'caj-ev-jj-ca1', type: 'yellow_card', teamKey: 'juventude', athleteName: 'EDUARDO RODRIGUES CHAVES' },
    ],
  },
  {
    teamAKey: 'flordavila',
    teamBKey: 'cananeia',
    scoreA: null,
    scoreB: null,
    status: 'scheduled',
    scheduledDate: '2026-12-19',
    scheduledTime: '15:30',
    venue: 'Campo do Larry',
    events: [],
  },
]

export function isCajatiChampionship(championship: { id: string; name: string; city: string }): boolean {
  if (championship.id === CAJATI_CHAMPIONSHIP_ID) return true
  const text = `${championship.name} ${championship.city}`.toLowerCase()
  return text.includes('cajati') && text.includes('cinquent')
}

export interface CajatiMergeResult {
  dataset: ChampionshipDataset
  addedAthletes: number
  mergedAthletes: number
  updatedMatches: number
  staleKnockoutMatchIds: string[]
  changed: boolean
}

/**
 * Idempotently merges all 12 official Excel rosters and Boletim 02 (14/12/2026) match results
 * into the existing Copa Cidade de Cajati championship without duplicating athletes or matches
 * and without touching future scheduled matches.
 */
export function mergeCajatiOfficialData(dataset: ChampionshipDataset): CajatiMergeResult {
  const champId = dataset.championship.id

  // Map each teamKey -> actual teamId in dataset (matches by Firestore ID or normalized alias)
  const teamIdByKey = new Map<string, string>()
  const logoByTeamId = new Map<string, string>()
  for (const spec of CAJATI_ROSTERS_2026) {
    const byId = dataset.teams.find((t) => t.id === spec.firestoreTeamId)
    if (byId) {
      teamIdByKey.set(spec.teamKey, byId.id)
      logoByTeamId.set(byId.id, spec.logoUrl)
      continue
    }
    const aliasSet = new Set(spec.aliases.map((a) => normalizePersonName(a)))
    const byName = dataset.teams.find((t) => aliasSet.has(normalizePersonName(t.name)))
    if (byName) {
      teamIdByKey.set(spec.teamKey, byName.id)
      logoByTeamId.set(byName.id, spec.logoUrl)
    }
  }

  let updatedTeams = 0
  const nextTeams = dataset.teams.map((team) => {
    const defaultLogo = logoByTeamId.get(team.id)
    if (!team.logoUrl && defaultLogo) {
      updatedTeams += 1
      return { ...team, logoUrl: defaultLogo }
    }
    return team
  })

  // 1. Merge / deduplicate athletes by (teamId, normalizedName) preserving existing cards/stats
  const nextAthletes = [...dataset.athletes]
  const indexByTeamAndName = new Map<string, number>()
  nextAthletes.forEach((ath, idx) => {
    indexByTeamAndName.set(`${ath.teamId}::${normalizePersonName(ath.name)}`, idx)
  })

  let addedAthletes = 0
  let mergedAthletes = 0

  for (const spec of CAJATI_ROSTERS_2026) {
    const teamId = teamIdByKey.get(spec.teamKey)
    if (!teamId) continue

    for (const member of spec.members) {
      const key = `${teamId}::${normalizePersonName(member.name)}`
      const existingIdx = indexByTeamAndName.get(key)
      if (existingIdx !== undefined) {
        const existing = nextAthletes[existingIdx]
        const existingSuspIds = new Set(existing.suspensions.map((s) => s.id))
        const extraSusp = (member.suspensions ?? []).filter((s) => !existingSuspIds.has(s.id))
        const patched: Athlete = {
          ...existing,
          position: existing.position ?? member.position,
          birthYear: existing.birthYear ?? member.birthYear,
          eligibilityNote: existing.eligibilityNote ?? member.eligibilityNote,
          documentNote: existing.documentNote ?? member.documentNote,
          staffTitle: existing.staffTitle ?? member.staffTitle,
          suspensions: extraSusp.length > 0 ? [...existing.suspensions, ...extraSusp] : existing.suspensions,
        }
        if (
          patched.position !== existing.position ||
          patched.birthYear !== existing.birthYear ||
          patched.eligibilityNote !== existing.eligibilityNote ||
          patched.documentNote !== existing.documentNote ||
          patched.staffTitle !== existing.staffTitle ||
          patched.suspensions.length !== existing.suspensions.length
        ) {
          nextAthletes[existingIdx] = patched
          mergedAthletes += 1
        }
      } else {
        const newAth: Athlete = {
          id: slugId(spec.teamKey, member.name),
          championshipId: champId,
          teamId,
          name: member.name,
          role: member.role ?? 'athlete',
          ...(member.position ? { position: member.position } : {}),
          ...(member.birthYear ? { birthYear: member.birthYear } : {}),
          ...(member.eligibilityNote ? { eligibilityNote: member.eligibilityNote } : {}),
          ...(member.documentNote ? { documentNote: member.documentNote } : {}),
          ...(member.staffTitle ? { staffTitle: member.staffTitle } : {}),
          registrationSource: 'official_roster',
          registeredAt: CAJATI_SYNC_TS,
          baselineGoals: 0,
          baselineYellowCards: [],
          baselineRedCards: [],
          suspensions: member.suspensions ?? [],
        }
        indexByTeamAndName.set(key, nextAthletes.length)
        nextAthletes.push(newAth)
        addedAthletes += 1
      }
    }
  }

  // Build quick athlete lookup for match events
  const athleteByTeamAndName = new Map<string, Athlete>()
  for (const ath of nextAthletes) {
    athleteByTeamAndName.set(`${ath.teamId}::${normalizePersonName(ath.name)}`, ath)
  }

  // 2. Update ONLY the 4 completed matches + 1 scheduled next match from Boletim 02
  // Also normalize any stray "Estádio Mangueirão" venue to "Cajati - SP" and detect
  // stale unplayed semifinal/final docs generated before the 8-team Quarter-Final rule.
  let updatedMatches = 0
  const hasQuarterFinals = dataset.matches.some((m) => m.stage === 'quarter_final')
  const staleKnockoutMatchIds: string[] = []

  const filteredMatches = dataset.matches.filter((match) => {
    if (
      !hasQuarterFinals &&
      (match.stage === 'semi_final' || match.stage === 'final') &&
      match.status === 'scheduled' &&
      match.events.length === 0 &&
      match.homeScore === null &&
      match.awayScore === null
    ) {
      staleKnockoutMatchIds.push(match.id)
      return false
    }
    return true
  })

  const nextMatches: Match[] = filteredMatches.map((match) => {
    const cleanedVenue = /mangueir/i.test(match.venue ?? '')
      ? 'Cajati - SP'
      : match.venue
    const venueWasFixed = cleanedVenue !== match.venue
    const baseMatch = venueWasFixed
      ? { ...match, venue: cleanedVenue, updatedAt: CAJATI_SYNC_TS }
      : match

    if (!baseMatch.homeTeamId || !baseMatch.awayTeamId) {
      if (venueWasFixed) updatedMatches += 1
      return baseMatch
    }

    const spec = CAJATI_BOLETIM_02_MATCHES.find((s) => {
      const idA = teamIdByKey.get(s.teamAKey)
      const idB = teamIdByKey.get(s.teamBKey)
      if (!idA || !idB) return false
      return (
        (baseMatch.homeTeamId === idA && baseMatch.awayTeamId === idB) ||
        (baseMatch.homeTeamId === idB && baseMatch.awayTeamId === idA)
      )
    })

    if (!spec) {
      if (venueWasFixed) updatedMatches += 1
      return baseMatch
    }

    const idA = teamIdByKey.get(spec.teamAKey)!
    const isDirect = baseMatch.homeTeamId === idA

    if (spec.status === 'scheduled') {
      // Only fill date/time/venue if still empty (never overwrite organizer's custom edits)
      if ((!baseMatch.scheduledDate || venueWasFixed) && baseMatch.status === 'scheduled') {
        updatedMatches += 1
        return {
          ...baseMatch,
          scheduledDate: baseMatch.scheduledDate ?? spec.scheduledDate,
          scheduledTime: baseMatch.scheduledTime ?? spec.scheduledTime ?? null,
          venue: spec.venue ?? baseMatch.venue,
          updatedAt: CAJATI_SYNC_TS,
        }
      }
      return baseMatch
    }

    // Completed match from Boletim 02: update only if not already finished with events
    const targetHomeScore = isDirect ? spec.scoreA : spec.scoreB
    const targetAwayScore = isDirect ? spec.scoreB : spec.scoreA

    if (
      baseMatch.status === 'finished' &&
      baseMatch.homeScore === targetHomeScore &&
      baseMatch.awayScore === targetAwayScore &&
      baseMatch.events.length >= spec.events.length
    ) {
      if (venueWasFixed) updatedMatches += 1
      return baseMatch
    }

    const existingEventIds = new Set(baseMatch.events.map((e) => e.id))
    const mergedEvents: MatchEvent[] = [...baseMatch.events]
    for (const evSpec of spec.events) {
      if (existingEventIds.has(evSpec.id)) continue
      const evTeamId = teamIdByKey.get(evSpec.teamKey)
      if (!evTeamId) continue
      const ath = athleteByTeamAndName.get(`${evTeamId}::${normalizePersonName(evSpec.athleteName)}`)
      mergedEvents.push({
        id: evSpec.id,
        type: evSpec.type,
        teamId: evTeamId,
        athleteId: ath?.id,
        athleteName: ath?.name ?? evSpec.athleteName,
        createdAt: CAJATI_SYNC_TS,
      })
    }

    updatedMatches += 1
    return {
      ...baseMatch,
      status: 'finished',
      homeScore: targetHomeScore,
      awayScore: targetAwayScore,
      scheduledDate: baseMatch.scheduledDate ?? spec.scheduledDate,
      events: mergedEvents,
      updatedAt: CAJATI_SYNC_TS,
    }
  })

  const needsRulesPatch =
    (dataset.championship.rules.bestThirdPlaceQualifiers ?? 0) !== 2 ||
    dataset.championship.rules.knockoutStartStage !== 'quarter_final'
  const needsStatusReset = staleKnockoutMatchIds.length > 0 && dataset.championship.status === 'knockout'

  const needsBulletinMeta =
    dataset.championship.bulletinLabel !== CAJATI_BOLETIM_LABEL ||
    dataset.championship.bulletinDate !== CAJATI_BOLETIM_DATE ||
    !dataset.championship.logoUrl ||
    !dataset.championship.brandColors ||
    needsRulesPatch ||
    needsStatusReset

  const nextChamp = needsBulletinMeta
    ? {
        ...dataset.championship,
        bulletinLabel: CAJATI_BOLETIM_LABEL,
        bulletinDate: CAJATI_BOLETIM_DATE,
        logoUrl: dataset.championship.logoUrl ?? CAJATI_DEFAULT_LOGO_URL,
        brandColors: dataset.championship.brandColors ?? { ...CAJATI_DEFAULT_BRAND_COLORS },
        status: needsStatusReset ? ('group_stage' as const) : dataset.championship.status,
        rules: {
          ...dataset.championship.rules,
          bestThirdPlaceQualifiers: dataset.championship.rules.bestThirdPlaceQualifiers ?? 2,
          knockoutStartStage: dataset.championship.rules.knockoutStartStage ?? 'quarter_final',
        },
        updatedAt: CAJATI_SYNC_TS,
      }
    : dataset.championship

  const changed =
    addedAthletes > 0 ||
    mergedAthletes > 0 ||
    updatedMatches > 0 ||
    updatedTeams > 0 ||
    staleKnockoutMatchIds.length > 0 ||
    needsBulletinMeta

  return {
    dataset: {
      ...dataset,
      championship: nextChamp,
      teams: nextTeams,
      athletes: nextAthletes,
      matches: nextMatches,
    },
    addedAthletes,
    mergedAthletes,
    updatedMatches,
    staleKnockoutMatchIds,
    changed,
  }
}

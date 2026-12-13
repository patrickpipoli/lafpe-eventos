import type React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

const STANDINGS_ROWS = [
  { pos: 1, team: 'ALOHA', badgeColor: '#0F684C', played: 6, gd: '+17', pts: 16 },
  { pos: 2, team: 'NACIONAL', badgeColor: '#1D4ED8', played: 6, gd: '+7', pts: 15 },
  { pos: 3, team: 'ATLÉTICO JUNIORS', badgeColor: '#B91C1C', played: 6, gd: '+13', pts: 13 },
  { pos: 4, team: 'ATL. ICAPARANO', badgeColor: '#15803D', played: 6, gd: '-2', pts: 6 },
]

const KNOCKOUT_MATCHES = [
  {
    label: 'QUARTAS • JOGO 37',
    home: 'ALOHA',
    homeColor: '#0F684C',
    away: 'BEIRA RIO',
    awayColor: '#991B1B',
  },
  {
    label: 'QUARTAS • JOGO 38',
    home: 'RESENHA',
    homeColor: '#10B981',
    away: 'ICAPARANO',
    awayColor: '#15803D',
  },
  {
    label: 'QUARTAS • JOGO 39',
    home: 'NACIONAL',
    homeColor: '#1D4ED8',
    away: 'UNESP',
    awayColor: '#0284C7',
  },
]

const STATS_ROWS = [
  {
    name: 'Matheus Gomes Davies',
    meta: 'Atlético Juniors • Artilharia',
    badge: '6 GOLS',
    tone: 'gold' as const,
  },
  {
    name: 'Guilherme Mendes',
    meta: 'Resenha • Artilharia',
    badge: '6 GOLS',
    tone: 'gold' as const,
  },
  {
    name: 'Roger Willie',
    meta: 'Atl. Icaparano • Disciplina & Suspensos',
    badge: '1 CV • SUSPENSO',
    tone: 'red' as const,
  },
]

export const Scene2AccessAndStats: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const shellIn = spring({ frame, fps, config: { damping: 16, stiffness: 110 } })

  // 3 clean sub-views inside the 285-frame (9.5s) window:
  // 0-95: Tabela | 95-190: Mata-Mata | 190-285: Artilharia, Cartões & Elencos
  const activeTab = frame < 95 ? 0 : frame < 190 ? 1 : 2
  const tabStartFrame = activeTab === 0 ? 0 : activeTab === 1 ? 95 : 190
  const tabEnter = spring({
    frame: frame - tabStartFrame,
    fps,
    config: { damping: 18, stiffness: 140 },
  })

  const tabs = ['Classificação', 'Mata-Mata', 'Artilharia & Cartões']

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 56px',
        gap: 28,
      }}
    >
      {/* Section Header */}
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: COLORS.gold400,
            marginBottom: 10,
          }}
        >
          Torcedor e atleta no mesmo app
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: '-0.03em',
            color: COLORS.white,
          }}
        >
          Tudo organizado no celular
        </div>
      </div>

      {/* Wide, High-Legibility Mobile App Card */}
      <div
        style={{
          width: '100%',
          maxWidth: 952,
          borderRadius: 40,
          backgroundColor: COLORS.pitch900,
          border: `3px solid rgba(245,196,0,0.45)`,
          boxShadow: '0 32px 90px rgba(0,0,0,0.7)',
          overflow: 'hidden',
          opacity: shellIn,
          transform: `translateY(${interpolate(shellIn, [0, 1], [32, 0])}px)`,
        }}
      >
        {/* Top Phone Status Handle */}
        <div
          style={{
            height: 40,
            backgroundColor: '#0B0D11',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 140,
              height: 10,
              borderRadius: 999,
              backgroundColor: 'rgba(255,255,255,0.16)',
            }}
          />
        </div>

        {/* App Inner Canvas */}
        <div style={{ padding: '28px 32px 34px' }}>
          {/* App Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 24,
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 30,
                  fontWeight: 800,
                  color: COLORS.white,
                }}
              >
                Iguapense Amador Livre 2026
              </div>
              <div
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 22,
                  fontWeight: 700,
                  color: COLORS.gold400,
                  marginTop: 4,
                }}
              >
                LAFPE • Boletim oficial atualizado
              </div>
            </div>

            <div
              style={{
                padding: '10px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(21,148,93,0.2)',
                border: '1.5px solid rgba(74,222,128,0.45)',
                fontFamily: FONTS.body,
                fontSize: 20,
                fontWeight: 800,
                color: COLORS.qual400,
              }}
            >
              ● AO VIVO
            </div>
          </div>

          {/* Navigation Chips */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 12,
              marginBottom: 26,
            }}
          >
            {tabs.map((tab, i) => {
              const isActive = i === activeTab
              return (
                <div
                  key={tab}
                  style={{
                    padding: '14px 12px',
                    borderRadius: 16,
                    textAlign: 'center',
                    fontFamily: FONTS.body,
                    fontSize: 22,
                    fontWeight: 800,
                    backgroundColor: isActive ? COLORS.gold500 : 'rgba(255,255,255,0.06)',
                    color: isActive ? COLORS.pitch950 : COLORS.inkMuted,
                    border: isActive
                      ? `2px solid ${COLORS.gold500}`
                      : '1.5px solid rgba(255,255,255,0.1)',
                  }}
                >
                  {tab}
                </div>
              )
            })}
          </div>

          {/* Active Subview */}
          <div
            style={{
              opacity: tabEnter,
              transform: `translateY(${interpolate(tabEnter, [0, 1], [18, 0])}px)`,
              minHeight: 430,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            {/* SUBVIEW 0: Standings Table */}
            {activeTab === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr 84px 96px 104px',
                    alignItems: 'center',
                    padding: '0 18px 6px',
                    fontFamily: FONTS.body,
                    fontSize: 21,
                    fontWeight: 800,
                    color: COLORS.inkSoft,
                    letterSpacing: '0.06em',
                  }}
                >
                  <span>#</span>
                  <span>GRUPO I</span>
                  <span style={{ textAlign: 'right' }}>J</span>
                  <span style={{ textAlign: 'right' }}>SG</span>
                  <span style={{ textAlign: 'right', color: COLORS.gold400 }}>PTS</span>
                </div>

                {STANDINGS_ROWS.map((row) => (
                  <div
                    key={row.team}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '64px 1fr 84px 96px 104px',
                      alignItems: 'center',
                      padding: '18px 18px',
                      borderRadius: 18,
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      borderLeft: `6px solid ${COLORS.qual600}`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONTS.score,
                        fontSize: 36,
                        fontWeight: 800,
                        color: COLORS.gold400,
                      }}
                    >
                      {row.pos}º
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          backgroundColor: row.badgeColor,
                          border: '2px solid rgba(255,255,255,0.45)',
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontFamily: FONTS.display,
                          fontSize: 27,
                          fontWeight: 700,
                          color: COLORS.white,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {row.team}
                      </span>
                    </div>

                    <span
                      style={{
                        textAlign: 'right',
                        fontFamily: FONTS.score,
                        fontSize: 34,
                        fontWeight: 700,
                        color: COLORS.inkMuted,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {row.played}
                    </span>
                    <span
                      style={{
                        textAlign: 'right',
                        fontFamily: FONTS.score,
                        fontSize: 34,
                        fontWeight: 700,
                        color: COLORS.white,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {row.gd}
                    </span>
                    <span
                      style={{
                        textAlign: 'right',
                        fontFamily: FONTS.score,
                        fontSize: 38,
                        fontWeight: 800,
                        color: COLORS.gold500,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {row.pts}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* SUBVIEW 1: Knockout Bracket */}
            {activeTab === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {KNOCKOUT_MATCHES.map((m) => (
                  <div
                    key={m.label}
                    style={{
                      borderRadius: 22,
                      padding: '20px 24px',
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      border: '1.5px solid rgba(255,255,255,0.12)',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONTS.body,
                        fontSize: 20,
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        color: COLORS.gold400,
                        marginBottom: 14,
                        textAlign: 'center',
                      }}
                    >
                      {m.label}
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 96px 1fr',
                        alignItems: 'center',
                        gap: 16,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 12,
                        }}
                      >
                        <span
                          style={{
                            fontFamily: FONTS.display,
                            fontSize: 28,
                            fontWeight: 800,
                            color: COLORS.white,
                            textAlign: 'right',
                          }}
                        >
                          {m.home}
                        </span>
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            backgroundColor: m.homeColor,
                            border: '2px solid rgba(255,255,255,0.45)',
                            flexShrink: 0,
                          }}
                        />
                      </div>

                      <div
                        style={{
                          padding: '8px 0',
                          borderRadius: 12,
                          backgroundColor: 'rgba(245,196,0,0.16)',
                          border: '1.5px solid rgba(245,196,0,0.45)',
                          textAlign: 'center',
                          fontFamily: FONTS.score,
                          fontSize: 30,
                          fontWeight: 800,
                          color: COLORS.gold400,
                          letterSpacing: '0.06em',
                        }}
                      >
                        VS
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          gap: 12,
                        }}
                      >
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            backgroundColor: m.awayColor,
                            border: '2px solid rgba(255,255,255,0.45)',
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontFamily: FONTS.display,
                            fontSize: 28,
                            fontWeight: 800,
                            color: COLORS.white,
                          }}
                        >
                          {m.away}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* SUBVIEW 2: Scorers, Cards, Suspensions & Rosters */}
            {activeTab === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {STATS_ROWS.map((item) => (
                  <div
                    key={item.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 18,
                      padding: '22px 24px',
                      borderRadius: 20,
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      border:
                        item.tone === 'red'
                          ? '1.5px solid rgba(220,38,38,0.45)'
                          : '1.5px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: FONTS.display,
                          fontSize: 28,
                          fontWeight: 700,
                          color: COLORS.white,
                        }}
                      >
                        {item.name}
                      </div>
                      <div
                        style={{
                          fontFamily: FONTS.body,
                          fontSize: 22,
                          fontWeight: 600,
                          color: COLORS.inkMuted,
                          marginTop: 4,
                        }}
                      >
                        {item.meta}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '10px 20px',
                        borderRadius: 14,
                        fontFamily: FONTS.score,
                        fontSize: 30,
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                        whiteSpace: 'nowrap',
                        backgroundColor:
                          item.tone === 'red'
                            ? 'rgba(220,38,38,0.22)'
                            : 'rgba(245,196,0,0.18)',
                        color: item.tone === 'red' ? COLORS.redSoft : COLORS.gold400,
                      }}
                    >
                      {item.badge}
                    </div>
                  </div>
                ))}

                <div
                  style={{
                    marginTop: 4,
                    padding: '16px 20px',
                    borderRadius: 16,
                    backgroundColor: 'rgba(245,196,0,0.1)',
                    border: '1.5px solid rgba(245,196,0,0.3)',
                    textAlign: 'center',
                    fontFamily: FONTS.body,
                    fontSize: 23,
                    fontWeight: 800,
                    color: COLORS.gold400,
                  }}
                >
                  Elencos oficiais • Cartões amarelos, vermelhos e suspensos
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

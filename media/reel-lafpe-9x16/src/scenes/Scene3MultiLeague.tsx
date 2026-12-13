import type React from 'react'
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

const OTHER_LEAGUES = [
  {
    code: 'LAF',
    title: 'Copa Litoral LAFPE',
    subtitle: 'Clubes regionais • Fase de grupos e mata-mata',
    status: 'NA LIGA',
  },
  {
    code: '40+',
    title: 'Campeonato Veteranos 40+',
    subtitle: 'Classificação, artilharia e elencos completos',
    status: 'NA LIGA',
  },
  {
    code: 'S20',
    title: 'Copa Base Sub-20',
    subtitle: 'Agenda oficial, placares e controle disciplinar',
    status: 'NA LIGA',
  },
]

export const Scene3MultiLeague: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 110 } })
  const featuredIn = spring({ frame: frame - 10, fps, config: { damping: 15, stiffness: 115 } })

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
      {/* Header */}
      <div
        style={{
          textAlign: 'center',
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [24, 0])}px)`,
        }}
      >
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
          Hub oficial de competições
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
          Vários campeonatos,
          <span style={{ color: COLORS.gold500, display: 'block' }}>um só ambiente</span>
        </div>
      </div>

      {/* Unified League Cards */}
      <div
        style={{
          width: '100%',
          maxWidth: 952,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* Featured Championship: Iguape 2026 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            padding: '28px 30px',
            borderRadius: 30,
            background:
              'linear-gradient(135deg, rgba(245,196,0,0.22) 0%, rgba(19,21,26,0.96) 65%)',
            border: `3px solid ${COLORS.gold500}`,
            boxShadow: '0 24px 64px rgba(245,196,0,0.18)',
            opacity: featuredIn,
            transform: `translateY(${interpolate(featuredIn, [0, 1], [28, 0])}px)`,
          }}
        >
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              backgroundColor: 'rgba(10,11,13,0.82)',
              border: '2px solid rgba(245,196,0,0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Img
              src={staticFile('iguape-brasao.png')}
              style={{ width: 72, height: 72, objectFit: 'contain' }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'inline-block',
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: COLORS.gold500,
                color: COLORS.pitch950,
                fontFamily: FONTS.body,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: '0.08em',
                marginBottom: 8,
              }}
            >
              DESTAQUE • IGUAPE — SP
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 32,
                fontWeight: 800,
                lineHeight: 1.15,
                color: COLORS.white,
              }}
            >
              Iguapense Amador Livre 2026
            </div>
            <div
              style={{
                fontFamily: FONTS.body,
                fontSize: 22,
                fontWeight: 600,
                color: COLORS.inkMuted,
                marginTop: 6,
              }}
            >
              13 equipes • Fase de grupos e mata-mata
            </div>
          </div>
        </div>

        {/* Other League Championships */}
        {OTHER_LEAGUES.map((league, idx) => {
          const itemIn = spring({
            frame: frame - (28 + idx * 14),
            fps,
            config: { damping: 16, stiffness: 115 },
          })
          return (
            <div
              key={league.title}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: '24px 28px',
                borderRadius: 26,
                backgroundColor: COLORS.pitch900,
                border: '2px solid rgba(255,255,255,0.12)',
                boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
                opacity: itemIn,
                transform: `translateX(${interpolate(itemIn, [0, 1], [40, 0])}px)`,
              }}
            >
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 20,
                  backgroundColor: 'rgba(245,196,0,0.12)',
                  border: '2px solid rgba(245,196,0,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: FONTS.score,
                  fontSize: 34,
                  fontWeight: 800,
                  color: COLORS.gold400,
                  flexShrink: 0,
                }}
              >
                {league.code}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 29,
                    fontWeight: 700,
                    color: COLORS.white,
                  }}
                >
                  {league.title}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 21,
                    fontWeight: 500,
                    color: COLORS.inkMuted,
                    marginTop: 4,
                  }}
                >
                  {league.subtitle}
                </div>
              </div>

              <div
                style={{
                  padding: '10px 18px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(21,148,93,0.18)',
                  border: '1.5px solid rgba(74,222,128,0.4)',
                  fontFamily: FONTS.body,
                  fontSize: 19,
                  fontWeight: 800,
                  color: COLORS.qual400,
                  whiteSpace: 'nowrap',
                }}
              >
                {league.status}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

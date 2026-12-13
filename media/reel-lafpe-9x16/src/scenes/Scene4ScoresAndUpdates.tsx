import type React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

export const Scene4ScoresAndUpdates: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 115 } })
  const scoreCardIn = spring({ frame: frame - 10, fps, config: { damping: 15, stiffness: 115 } })
  const postponedCardIn = spring({
    frame: frame - 34,
    fps,
    config: { damping: 15, stiffness: 110 },
  })

  const pulseOpacity = interpolate(Math.sin(frame * 0.22), [-1, 1], [0.55, 1])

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
          Transparência em cada rodada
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
          Placares e avisos claros
        </div>
      </div>

      {/* Broadcast Scoreboard Card (Symmetrical, Spacious, Crystal-Clear) */}
      <div
        style={{
          width: '100%',
          maxWidth: 952,
          borderRadius: 34,
          padding: '30px 34px',
          background: 'linear-gradient(155deg, #1A1F2B 0%, #11131A 100%)',
          border: `3px solid rgba(245,196,0,0.48)`,
          boxShadow: '0 28px 80px rgba(0,0,0,0.65)',
          opacity: scoreCardIn,
          transform: `translateY(${interpolate(scoreCardIn, [0, 1], [32, 0])}px)`,
        }}
      >
        {/* Top Metadata Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 22,
            borderBottom: '1.5px solid rgba(255,255,255,0.1)',
            marginBottom: 28,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.body,
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: COLORS.gold400,
            }}
          >
            QUARTAS • ESTÁDIO MANGUEIRÃO
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 18px',
              borderRadius: 999,
              backgroundColor: 'rgba(21,148,93,0.22)',
              border: '1.5px solid rgba(74,222,128,0.5)',
              fontFamily: FONTS.body,
              fontSize: 20,
              fontWeight: 800,
              color: COLORS.qual400,
              opacity: pulseOpacity,
            }}
          >
            ● AO VIVO
          </span>
        </div>

        {/* 3-Column Symmetrical Scoreboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 236px 1fr',
            alignItems: 'center',
            gap: 20,
          }}
        >
          {/* Home Team */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: '50%',
                backgroundColor: '#0F684C',
                border: '3px solid rgba(255,255,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONTS.score,
                fontSize: 34,
                fontWeight: 800,
                color: COLORS.white,
              }}
            >
              ALO
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 32,
                fontWeight: 800,
                color: COLORS.white,
                textAlign: 'center',
              }}
            >
              ALOHA
            </div>
          </div>

          {/* Center Score Pill */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              padding: '18px 22px',
              borderRadius: 24,
              backgroundColor: 'rgba(10,11,13,0.9)',
              border: `2.5px solid ${COLORS.gold500}`,
              boxShadow: '0 12px 32px rgba(245,196,0,0.18)',
            }}
          >
            <span
              style={{
                fontFamily: FONTS.score,
                fontSize: 82,
                fontWeight: 800,
                lineHeight: 1,
                color: COLORS.gold500,
                textAlign: 'center',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              2
            </span>
            <span
              style={{
                fontFamily: FONTS.score,
                fontSize: 44,
                fontWeight: 700,
                color: COLORS.inkSoft,
                padding: '0 8px',
              }}
            >
              ×
            </span>
            <span
              style={{
                fontFamily: FONTS.score,
                fontSize: 82,
                fontWeight: 800,
                lineHeight: 1,
                color: COLORS.white,
                textAlign: 'center',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              1
            </span>
          </div>

          {/* Away Team */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: '50%',
                backgroundColor: '#1D4ED8',
                border: '3px solid rgba(255,255,255,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONTS.score,
                fontSize: 34,
                fontWeight: 800,
                color: COLORS.white,
              }}
            >
              NAC
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 32,
                fontWeight: 800,
                color: COLORS.white,
                textAlign: 'center',
              }}
            >
              NACIONAL
            </div>
          </div>
        </div>

        {/* Footer Sync Note */}
        <div
          style={{
            marginTop: 26,
            paddingTop: 18,
            borderTop: '1.5px solid rgba(255,255,255,0.08)',
            textAlign: 'center',
            fontFamily: FONTS.body,
            fontSize: 22,
            fontWeight: 600,
            color: COLORS.inkMuted,
          }}
        >
          Placar, gols e súmula atualizados na hora para todo mundo
        </div>
      </div>

      {/* Postponed Match Transparency Card */}
      <div
        style={{
          width: '100%',
          maxWidth: 952,
          borderRadius: 30,
          padding: '28px 34px',
          background:
            'linear-gradient(135deg, rgba(245,158,11,0.18) 0%, rgba(25,20,12,0.94) 100%)',
          border: `2.5px solid ${COLORS.amber500}`,
          boxShadow: '0 20px 56px rgba(0,0,0,0.55)',
          opacity: postponedCardIn,
          transform: `translateY(${interpolate(postponedCardIn, [0, 1], [32, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
          }}
        >
          <span
            style={{
              padding: '8px 20px',
              borderRadius: 999,
              backgroundColor: COLORS.amber500,
              color: COLORS.pitch950,
              fontFamily: FONTS.body,
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '0.08em',
            }}
          >
            JOGO ADIADO
          </span>
          <span
            style={{
              fontFamily: FONTS.body,
              fontSize: 22,
              fontWeight: 700,
              color: '#FDE68A',
            }}
          >
            Agenda oficial atualizada
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 14,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 32,
              fontWeight: 800,
              color: COLORS.white,
            }}
          >
            RESENHA × ATL. ICAPARANO
          </span>
          <span
            style={{
              fontFamily: FONTS.score,
              fontSize: 32,
              fontWeight: 700,
              color: '#FDE68A',
              whiteSpace: 'nowrap',
            }}
          >
            NOVA DATA EM BREVE
          </span>
        </div>

        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 23,
            fontWeight: 500,
            lineHeight: 1.4,
            color: COLORS.amber100,
          }}
        >
          Mudanças de horário e adiamentos comunicados com clareza para atletas, comissões e
          torcida.
        </div>
      </div>
    </div>
  )
}

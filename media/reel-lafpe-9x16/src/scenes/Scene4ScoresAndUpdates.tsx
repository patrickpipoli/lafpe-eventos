import type React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

const GOAL_FRAME = 55

export const Scene4ScoresAndUpdates: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 115 } })
  const scoreCardIn = spring({ frame: frame - 8, fps, config: { damping: 15, stiffness: 115 } })
  const postponedCardIn = spring({
    frame: frame - 26,
    fps,
    config: { damping: 15, stiffness: 110 },
  })

  // Goal celebration choreography starting at GOAL_FRAME (55f = ~1.8s into Scene 4)
  const isGoalScored = frame >= GOAL_FRAME
  const goalSpring = spring({
    frame: frame - GOAL_FRAME,
    fps,
    config: { damping: 11, stiffness: 160, mass: 0.7 },
  })

  // Smooth vertical flip for the home score digit (1 -> 2)
  const oldDigitY = interpolate(frame, [GOAL_FRAME - 2, GOAL_FRAME + 10], [0, -78], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const oldDigitOpacity = interpolate(frame, [GOAL_FRAME - 2, GOAL_FRAME + 7], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  const newDigitY = interpolate(goalSpring, [0, 1], [78, 0])
  const newDigitScale = interpolate(
    frame,
    [GOAL_FRAME, GOAL_FRAME + 9, GOAL_FRAME + 22],
    [0.85, 1.26, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  )

  // Radiant golden flash across the scoreboard card on goal
  const goalFlashOpacity = interpolate(
    frame,
    [GOAL_FRAME, GOAL_FRAME + 6, GOAL_FRAME + 28, GOAL_FRAME + 48],
    [0, 0.95, 0.35, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  )

  const goalSweepX = interpolate(frame, [GOAL_FRAME, GOAL_FRAME + 32], [-420, 1080], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

  // "GOL DO ALOHA!" celebration pill pops in and settles cleanly
  const goalBannerPop = spring({
    frame: frame - (GOAL_FRAME + 2),
    fps,
    config: { damping: 12, stiffness: 170 },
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

      {/* Broadcast Scoreboard Card with Live Goal Celebration */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 952,
          borderRadius: 34,
          padding: '30px 34px',
          background: 'linear-gradient(155deg, #1A1F2B 0%, #11131A 100%)',
          border: `3px solid ${isGoalScored ? COLORS.gold500 : 'rgba(245,196,0,0.45)'}`,
          boxShadow: isGoalScored
            ? `0 28px 90px rgba(245,196,0,${0.18 + goalFlashOpacity * 0.28})`
            : '0 28px 80px rgba(0,0,0,0.65)',
          overflow: 'hidden',
          opacity: scoreCardIn,
          transform: `translateY(${interpolate(scoreCardIn, [0, 1], [32, 0])}px)`,
        }}
      >
        {/* Golden Light Sweep when Goal Hits */}
        {isGoalScored && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: goalSweepX,
              width: 320,
              background:
                'linear-gradient(105deg, transparent 0%, rgba(245,196,0,0.28) 50%, transparent 100%)',
              opacity: goalFlashOpacity,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Top Metadata Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 22,
            borderBottom: '1.5px solid rgba(255,255,255,0.1)',
            marginBottom: 24,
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

          {isGoalScored ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 22px',
                borderRadius: 999,
                backgroundColor: COLORS.gold500,
                color: COLORS.pitch950,
                fontFamily: FONTS.display,
                fontSize: 21,
                fontWeight: 800,
                letterSpacing: '0.05em',
                boxShadow: '0 8px 26px rgba(245,196,0,0.45)',
                transform: `scale(${interpolate(goalBannerPop, [0, 1], [0.65, 1])})`,
                opacity: goalBannerPop,
              }}
            >
              ⚽ SAIU O GOL! • 39&apos; 2T
            </span>
          ) : (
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
              ● AO VIVO • 38&apos; 2T
            </span>
          )}
        </div>

        {/* 3-Column Symmetrical Scoreboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 248px 1fr',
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
              transform: isGoalScored
                ? `scale(${interpolate(goalBannerPop, [0, 0.5, 1], [1, 1.06, 1])})`
                : 'scale(1)',
            }}
          >
            <div
              style={{
                width: 86,
                height: 86,
                borderRadius: '50%',
                backgroundColor: '#0F684C',
                border: isGoalScored
                  ? `4px solid ${COLORS.gold500}`
                  : '3px solid rgba(255,255,255,0.45)',
                boxShadow: isGoalScored ? '0 0 28px rgba(245,196,0,0.45)' : 'none',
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
                color: isGoalScored ? COLORS.gold400 : COLORS.white,
                textAlign: 'center',
              }}
            >
              ALOHA
            </div>
          </div>

          {/* Center Score Pill with Animated Digit Roll (1 -> 2) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              padding: '18px 22px',
              borderRadius: 24,
              backgroundColor: isGoalScored ? 'rgba(245,196,0,0.14)' : 'rgba(10,11,13,0.9)',
              border: `3px solid ${COLORS.gold500}`,
              boxShadow: isGoalScored
                ? '0 14px 40px rgba(245,196,0,0.34)'
                : '0 12px 32px rgba(245,196,0,0.16)',
            }}
          >
            {/* Animated Home Score Slot */}
            <div
              style={{
                position: 'relative',
                height: 86,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  fontFamily: FONTS.score,
                  fontSize: 84,
                  fontWeight: 800,
                  lineHeight: 1,
                  color: COLORS.white,
                  fontVariantNumeric: 'tabular-nums',
                  transform: `translateY(${oldDigitY}px)`,
                  opacity: oldDigitOpacity,
                }}
              >
                1
              </span>
              {isGoalScored && (
                <span
                  style={{
                    position: 'absolute',
                    fontFamily: FONTS.score,
                    fontSize: 84,
                    fontWeight: 800,
                    lineHeight: 1,
                    color: COLORS.gold500,
                    fontVariantNumeric: 'tabular-nums',
                    transform: `translateY(${newDigitY}px) scale(${newDigitScale})`,
                  }}
                >
                  2
                </span>
              )}
            </div>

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
                fontSize: 84,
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
                width: 86,
                height: 86,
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

        {/* Footer Sync Note / Goal Scorer Ticker */}
        <div
          style={{
            marginTop: 26,
            paddingTop: 18,
            borderTop: '1.5px solid rgba(255,255,255,0.08)',
            textAlign: 'center',
            fontFamily: FONTS.body,
            fontSize: 22,
            fontWeight: isGoalScored ? 800 : 600,
            color: isGoalScored ? COLORS.gold400 : COLORS.inkMuted,
          }}
        >
          {isGoalScored
            ? '⚽ GOL DO ALOHA! Placar e súmula atualizados na hora'
            : 'Placar, gols e súmula atualizados na hora para todo mundo'}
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

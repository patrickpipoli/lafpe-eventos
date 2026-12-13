import type React from 'react'
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

export const Scene5Outro: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const shieldIn = spring({ frame, fps, config: { damping: 14, stiffness: 115 } })
  const handleIn = spring({ frame: frame - 10, fps, config: { damping: 16, stiffness: 115 } })
  const creditIn = spring({ frame: frame - 24, fps, config: { damping: 16, stiffness: 110 } })

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 64px',
        gap: 30,
        textAlign: 'center',
      }}
    >
      {/* LAFPE Shield */}
      <div
        style={{
          width: 248,
          height: 248,
          borderRadius: 58,
          background: 'linear-gradient(145deg, rgba(245,196,0,0.25), rgba(19,21,26,0.96))',
          border: `3.5px solid ${COLORS.gold500}`,
          boxShadow: '0 28px 84px rgba(245,196,0,0.28)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: shieldIn,
          transform: `scale(${interpolate(shieldIn, [0, 1], [0.8, 1])})`,
        }}
      >
        <Img
          src={staticFile('lafpe-logo.png')}
          style={{ width: 184, height: 184, objectFit: 'contain' }}
        />
      </div>

      {/* Handle & CTA */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          opacity: handleIn,
          transform: `translateY(${interpolate(handleIn, [0, 1], [24, 0])}px)`,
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
          }}
        >
          Acompanhe as competições
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 72,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            color: COLORS.white,
            lineHeight: 1.05,
          }}
        >
          @lafpeeventos
        </div>

        <div
          style={{
            marginTop: 6,
            padding: '18px 42px',
            borderRadius: 999,
            backgroundColor: COLORS.gold500,
            color: COLORS.pitch950,
            fontFamily: FONTS.display,
            fontSize: 28,
            fontWeight: 800,
            boxShadow: '0 16px 42px rgba(245,196,0,0.32)',
          }}
        >
          LAFPE Eventos Esportivos
        </div>
      </div>

      {/* Discrete & Clear Digital Lab Credit Lockup */}
      <div
        style={{
          marginTop: 22,
          padding: '24px 40px',
          borderRadius: 24,
          backgroundColor: 'rgba(255,255,255,0.05)',
          border: '1.5px solid rgba(255,255,255,0.14)',
          opacity: creditIn,
          transform: `translateY(${interpolate(creditIn, [0, 1], [24, 0])}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 24,
            fontWeight: 600,
            color: COLORS.inkMuted,
          }}
        >
          Plataforma desenvolvida por{' '}
          <span style={{ color: COLORS.white, fontWeight: 800 }}>Digital Lab</span>
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 28,
            fontWeight: 700,
            color: COLORS.gold400,
            marginTop: 6,
          }}
        >
          somosdigitallab.site
        </div>
      </div>
    </div>
  )
}

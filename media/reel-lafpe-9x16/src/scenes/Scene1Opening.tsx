import type React from 'react'
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS, FONTS } from '../theme'

export const Scene1Opening: React.FC = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const logoPop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } })
  const titleIn = spring({ frame: frame - 10, fps, config: { damping: 16, stiffness: 110 } })
  const cardIn = spring({ frame: frame - 24, fps, config: { damping: 16, stiffness: 100 } })
  const creditOpacity = interpolate(frame, [45, 70], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })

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
        gap: 32,
      }}
    >
      {/* LAFPE Official Shield */}
      <div
        style={{
          width: 224,
          height: 224,
          borderRadius: 52,
          background: 'linear-gradient(145deg, rgba(245,196,0,0.22), rgba(19,21,26,0.95))',
          border: `3px solid ${COLORS.gold500}`,
          boxShadow: '0 24px 72px rgba(245, 196, 0, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${interpolate(logoPop, [0, 1], [0.75, 1])})`,
          opacity: logoPop,
        }}
      >
        <Img
          src={staticFile('lafpe-logo.png')}
          style={{ width: 164, height: 164, objectFit: 'contain' }}
        />
      </div>

      {/* Headline Block */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
          opacity: titleIn,
          transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: COLORS.gold400,
          }}
        >
          Bola rolando • Plataforma oficial
        </div>

        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 68,
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: '-0.03em',
            textAlign: 'center',
            color: COLORS.white,
          }}
        >
          LAFPE{' '}
          <span style={{ color: COLORS.gold500, display: 'block' }}>Eventos Esportivos</span>
        </div>

        <div
          style={{
            marginTop: 4,
            padding: '12px 30px',
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.08)',
            border: '1.5px solid rgba(255,255,255,0.18)',
            fontFamily: FONTS.display,
            fontSize: 30,
            fontWeight: 700,
            color: COLORS.white,
          }}
        >
          @lafpeeventos
        </div>
      </div>

      {/* Mobile Instant Access Strip */}
      <div
        style={{
          width: '100%',
          maxWidth: 880,
          borderRadius: 32,
          padding: '28px 30px',
          background: 'linear-gradient(180deg, rgba(25,29,38,0.95) 0%, rgba(15,17,22,0.95) 100%)',
          border: '2px solid rgba(245, 196, 0, 0.35)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.55)',
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [36, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 22,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 28,
              fontWeight: 700,
              color: COLORS.white,
            }}
          >
            Acesso imediato no celular
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 18px',
              borderRadius: 999,
              backgroundColor: 'rgba(21,148,93,0.2)',
              border: '1.5px solid rgba(74,222,128,0.45)',
              fontFamily: FONTS.body,
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: COLORS.qual400,
              textTransform: 'uppercase',
            }}
          >
            ● ONLINE
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 16,
          }}
        >
          {['Tabela & Grupos', 'Mata-Mata', 'Artilharia'].map((item) => (
            <div
              key={item}
              style={{
                padding: '18px 14px',
                borderRadius: 18,
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                textAlign: 'center',
                fontFamily: FONTS.body,
                fontSize: 24,
                fontWeight: 700,
                color: COLORS.white,
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>

      {/* Subtle Digital Lab Signature */}
      <div
        style={{
          opacity: creditOpacity,
          fontFamily: FONTS.body,
          fontSize: 24,
          fontWeight: 600,
          color: COLORS.inkMuted,
          letterSpacing: '0.02em',
        }}
      >
        Desenvolvido por{' '}
        <span style={{ color: COLORS.gold400, fontWeight: 800 }}>Digital Lab</span> •
        somosdigitallab.site
      </div>
    </div>
  )
}

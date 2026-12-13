import type React from 'react'
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion'
import { Scene1Opening } from './scenes/Scene1Opening'
import { Scene2AccessAndStats } from './scenes/Scene2AccessAndStats'
import { Scene3MultiLeague } from './scenes/Scene3MultiLeague'
import { Scene4ScoresAndUpdates } from './scenes/Scene4ScoresAndUpdates'
import { Scene5Outro } from './scenes/Scene5Outro'
import { COLORS, FONTS, SCENES, TOTAL_FRAMES } from './theme'

const GOOGLE_FONTS_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Manrope:wght@500;600;700;800&family=Sora:wght@600;700;800&display=swap');
* { box-sizing: border-box; }
`

export const LafpeReel9x16: React.FC = () => {
  const frame = useCurrentFrame()

  const activeScene =
    SCENES.find(
      (s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames,
    ) ?? SCENES[SCENES.length - 1]

  const beamX = interpolate(frame, [0, TOTAL_FRAMES], [-120, 120])

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.pitch950,
        color: COLORS.white,
        fontFamily: FONTS.body,
        overflow: 'hidden',
      }}
    >
      <style>{GOOGLE_FONTS_CSS}</style>

      {/* Stadium Background Layer */}
      <AbsoluteFill
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 12%, rgba(245, 196, 0, 0.22), transparent 50%),
            radial-gradient(circle at 82% 84%, rgba(21, 148, 93, 0.14), transparent 46%),
            repeating-linear-gradient(
              90deg,
              rgba(255, 255, 255, 0.022) 0px,
              rgba(255, 255, 255, 0.022) 54px,
              transparent 54px,
              transparent 108px
            )
          `,
        }}
      />

      {/* Animated Floodlight Sweep */}
      <div
        style={{
          position: 'absolute',
          top: -260,
          left: -260,
          width: 1600,
          height: 920,
          background:
            'linear-gradient(115deg, transparent 26%, rgba(245,196,0,0.09) 48%, rgba(255,255,255,0.05) 52%, transparent 74%)',
          transform: `translateX(${beamX}px) rotate(-10deg)`,
        }}
      />

      {/* Subtle Pitch Arc */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: -460,
          width: 1280,
          height: 1280,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          border: '2px solid rgba(245,196,0,0.12)',
        }}
      />

      {/* Top 5-Segment Progress Bar (Safe above Reels chrome) */}
      <div
        style={{
          position: 'absolute',
          top: 66,
          left: 48,
          right: 48,
          display: 'grid',
          gridTemplateColumns: '210fr 285fr 195fr 216fr 234fr',
          gap: 12,
          zIndex: 20,
        }}
      >
        {SCENES.map((s) => {
          const progress = interpolate(
            frame,
            [s.startFrame, s.startFrame + s.durationInFrames],
            [0, 100],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
          return (
            <div
              key={s.id}
              style={{
                height: 7,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.18)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${progress}%`,
                  height: '100%',
                  background: `linear-gradient(90deg, ${COLORS.gold500}, ${COLORS.gold400})`,
                }}
              />
            </div>
          )
        })}
      </div>

      {/* Top Brand Bug */}
      <div
        style={{
          position: 'absolute',
          top: 102,
          left: 48,
          right: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 20,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 22px 10px 12px',
            borderRadius: 999,
            backgroundColor: 'rgba(19,21,26,0.85)',
            border: '1.5px solid rgba(245,196,0,0.35)',
          }}
        >
          <Img
            src={staticFile('lafpe-logo.png')}
            style={{ width: 38, height: 38, objectFit: 'contain' }}
          />
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 24,
              fontWeight: 700,
              color: COLORS.white,
            }}
          >
            @lafpeeventos
          </span>
        </div>

        <div
          style={{
            padding: '10px 20px',
            borderRadius: 999,
            backgroundColor: 'rgba(245,196,0,0.14)',
            border: '1.5px solid rgba(245,196,0,0.32)',
            fontFamily: FONTS.score,
            fontSize: 26,
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: COLORS.gold400,
          }}
        >
          {activeScene.label}
        </div>
      </div>

      {/* Main Content Stage (Safe Zone: top 190px, bottom 390px) */}
      <div
        style={{
          position: 'absolute',
          top: 190,
          bottom: 390,
          left: 0,
          right: 0,
          zIndex: 10,
        }}
      >
        <Sequence from={SCENES[0].startFrame} durationInFrames={SCENES[0].durationInFrames}>
          <Scene1Opening />
          <Sequence from={6}>
            <Audio src={staticFile(SCENES[0].audioFile)} volume={1} />
          </Sequence>
        </Sequence>
        <Sequence from={SCENES[1].startFrame} durationInFrames={SCENES[1].durationInFrames}>
          <Scene2AccessAndStats />
          <Sequence from={6}>
            <Audio src={staticFile(SCENES[1].audioFile)} volume={1} />
          </Sequence>
        </Sequence>
        <Sequence from={SCENES[2].startFrame} durationInFrames={SCENES[2].durationInFrames}>
          <Scene3MultiLeague />
          <Sequence from={6}>
            <Audio src={staticFile(SCENES[2].audioFile)} volume={1} />
          </Sequence>
        </Sequence>
        <Sequence from={SCENES[3].startFrame} durationInFrames={SCENES[3].durationInFrames}>
          <Scene4ScoresAndUpdates />
          <Sequence from={6}>
            <Audio src={staticFile(SCENES[3].audioFile)} volume={1} />
          </Sequence>
        </Sequence>
        <Sequence from={SCENES[4].startFrame} durationInFrames={SCENES[4].durationInFrames}>
          <Scene5Outro />
          <Sequence from={6}>
            <Audio src={staticFile(SCENES[4].audioFile)} volume={1} />
          </Sequence>
        </Sequence>
      </div>

      {/* On-Screen Caption Pill (Positioned inside Reels/Shorts Safe Zone) */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          right: 56,
          bottom: 224,
          display: 'flex',
          justifyContent: 'center',
          zIndex: 25,
        }}
      >
        <div
          style={{
            maxWidth: 940,
            padding: '22px 32px',
            borderRadius: 24,
            backgroundColor: 'rgba(10,11,13,0.92)',
            border: `2.5px solid ${COLORS.gold500}`,
            boxShadow: '0 18px 50px rgba(0,0,0,0.65)',
            fontFamily: FONTS.display,
            fontSize: 34,
            fontWeight: 700,
            lineHeight: 1.28,
            textAlign: 'center',
            color: COLORS.white,
          }}
        >
          {activeScene.caption}
        </div>
      </div>
    </AbsoluteFill>
  )
}

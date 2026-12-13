import type React from 'react'
import { Composition } from 'remotion'
import { LafpeReel9x16 } from './LafpeReel9x16'
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from './theme'

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="LafpeReel9x16"
      component={LafpeReel9x16}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  )
}

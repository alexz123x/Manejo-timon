import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect } from 'react'

import { DrivingScreen } from '@/components/volante/driving-screen'
import { CheckingSensors, PortraitRequired, RotatePrompt } from '@/components/volante/start-screens'
import { useVolante } from '@/components/volante/use-volante'
import { exitFullscreen, unlockOrientation } from '@/hooks/use-screen-orientation'

export const Route = createFileRoute('/volante')({
  head: () => ({
    meta: [{ title: 'Volante — Modo Volante' }],
  }),
  component: VolantePage,
})

function VolantePage() {
  const v = useVolante()
  const navigate = useNavigate()

  // Leaving the page (e.g. browser back) must not keep landscape pinned.
  useEffect(() => () => unlockOrientation(), [])

  const exit = useCallback(() => {
    unlockOrientation()
    exitFullscreen()
    void navigate({ to: '/' })
  }, [navigate])

  switch (v.phase) {
    case 'checking':
      return <CheckingSensors />
    case 'need-portrait':
      return (
        <PortraitRequired
          status={v.sensorStatus}
          onRequestAccess={v.requestSensorAccess}
          onTouchMode={v.startWithoutSensors}
        />
      )
    case 'rotate':
      return (
        <RotatePrompt
          rotationDeg={v.rotationDeg}
          status={v.sensorStatus}
          onRequestAccess={v.requestSensorAccess}
          onTouchMode={v.startWithoutSensors}
        />
      )
    case 'calibrating':
    case 'driving':
      return (
        <DrivingScreen
          calibrating={v.phase === 'calibrating'}
          calibration={v.calibration}
          mode={v.mode}
          side={v.side}
          screen={v.screen}
          angle={v.phase === 'driving' ? v.angle : 0}
          steering={v.phase === 'driving' ? v.steering : 0}
          range={v.range}
          tooFlat={v.tooFlat}
          onRecalibrate={v.recalibrate}
          onCycleRange={v.cycleRange}
          onTouchAngle={v.setTouchAngle}
          onPedal={v.setPedal}
          onExit={exit}
        />
      )
  }
}

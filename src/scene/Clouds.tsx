import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type Group, type Mesh } from 'three'
import type { DayPart } from '../story/daylight'
import { Ball, ClayBatch, type P } from './Clay'

const cloudShapes: { position: P; size: number }[] = [
  { position: [-12, 11.4, -13], size: 1.05 },
  { position: [5, 13.2, -12], size: 1.14 },
  { position: [16, 9.4, -17], size: .83 },
  { position: [27, 14.2, -14], size: 1.28 },
]

// Stagger cloud banks so another bank arrives while one leaves the frame.
const bankSpacing = 50
const banks = [-1, 0, 1, 2]
const skySpan = bankSpacing * banks.length
const formations = banks.flatMap(bank => cloudShapes.map(({ position: [x, y, z], size }) => ({
  position: [x + bank * bankSpacing, y, z] as P,
  size,
})))
const windSpeed = .63

const colors: Record<DayPart, [string, string]> = {
  morning: ['#fff0df', '#dfc5c6'],
  afternoon: ['#fbfdff', '#ccddeb'],
  evening: ['#f8d8cc', '#c9a8c5'],
  night: ['#7c94b5', '#596d90'],
}

export function Clouds({ dayPart, reduce }: { dayPart: DayPart; reduce: boolean }) {
  const groups = useRef<(Group | null)[]>([])
  const [top, underside] = colors[dayPart]
  useFrame(({ clock, size }) => {
    const portrait = size.width / size.height < .85
    const wind = reduce ? 0 : clock.elapsedTime * windSpeed
    formations.forEach(({ position, size: baseSize }, index) => {
      const cloud = groups.current[index]
      if (!cloud) return
      const billow = reduce ? 0 : Math.sin(clock.elapsedTime * .46 + index * 1.6)
      cloud.position.x = (position[0] + wind + skySpan / 2) % skySpan - skySpan / 2
      cloud.position.y = position[1] - (portrait ? 7.8 : 0) + billow * .13
      cloud.scale.set(baseSize * (1 + billow * .035), baseSize * (1 + billow * .075), baseSize)
    })
  })

  return <group name="clouds">
    {formations.map(({ position, size }, index) => (
      <group key={index} position={position} scale={size} ref={cloud => { groups.current[index] = cloud }}>
        <ClayBatch key={dayPart}>
          <Ball p={[0, -.18, 0]} s={[2.45, .46, .80]} c={underside}/>
          <Ball p={[-1.48, .03, -.05]} s={[1.10, .57, .73]} c={top}/>
          <Ball p={[-.48, .32, -.11]} s={[1.26, .91, .80]} c={top}/>
          <Ball p={[.72, .24, -.09]} s={[1.28, .74, .84]} c={top}/>
          <Ball p={[1.65, -.01, -.03]} s={[.94, .49, .72]} c={top}/>
        </ClayBatch>
      </group>
    ))}
  </group>
}

export function SkyLight({ body }: { body: 'moon' | 'sun' }) {
  const sun = body === 'sun'
  const surface = useRef<Mesh>(null!)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    const ctx = canvas.getContext('2d')!
    const halo = ctx.createRadialGradient(96,96,44,96,96,94)
    halo.addColorStop(0,sun?'rgba(255,210,117,.55)':'rgba(248,224,186,.23)')
    halo.addColorStop(.46,sun?'rgba(255,214,142,.22)':'rgba(236,218,188,.065)')
    halo.addColorStop(1,'rgba(236,218,188,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0,0,192,192)

    const disc = ctx.createLinearGradient(48,57,143,145)
    disc.addColorStop(0,sun?'#fff8d2':'#fff4d7')
    disc.addColorStop(1,sun?'#ffd778':'#d2d8de')
    ctx.fillStyle = disc
    ctx.beginPath()
    ctx.arc(96,96,46,0,Math.PI*2)
    ctx.fill()

    if (!sun) {
      ctx.fillStyle = 'rgba(123,143,166,.14)'
      for (const [x,y,width,height] of [[79,86,10,7],[104,103,13,9],[114,79,7,11],[83,113,6,8]]) {
        ctx.beginPath()
        ctx.ellipse(x,y,width,height,-.32,0,Math.PI*2)
        ctx.fill()
      }
    }
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    return result
  }, [sun])

  useEffect(() => () => texture.dispose(), [texture])
  useFrame(({ camera, size }) => {
    if (!surface.current) return
    const portrait = size.width / size.height < .85
    surface.current.position.x = sun ? (portrait ? 21 : 17) : 28
    surface.current.position.y = portrait ? (sun ? -1.85 : -2.6) : (sun ? 8 : 7)
    surface.current.quaternion.copy(camera.quaternion)
  })

  return <mesh ref={surface} position={sun ? [17,8,-30] : [28,7,-31]} name={body}>
    <planeGeometry args={sun ? [5.7,5.7] : [4.15,4.15]}/>
    <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} fog={false}/>
  </mesh>
}

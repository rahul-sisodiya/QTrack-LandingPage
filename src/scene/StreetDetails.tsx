import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Ball, Blob, Box, ClayBatch, type P } from './Clay'

const metal = '#637c85'
const wheelCenters = [-.47, .47]

function Tube({ from, to, radius, color }: { from: P; to: P; radius: number; color: string }) {
  const { center, length, rotation } = useMemo(() => {
    const start = new T.Vector3(...from)
    const axis = new T.Vector3(...to).sub(start)
    const length = axis.length()
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
    return { center: start.addScaledVector(axis, length * .5), length, rotation }
  }, [from, to])

  return <mesh position={center} quaternion={rotation}>
    <cylinderGeometry args={[radius, radius, length, 8]}/>
    <meshStandardMaterial color={color}/>
  </mesh>
}

function Bicycle({ z, color }: { z: number; color: string }) {
  const crank: P = [-.04,.26,0]
  const seatPost: P = [-.22,.59,0]
  const steering: P = [.29,.61,0]
  return <group position={[0,0,z]}>
    <Blob p={[0,.008,0]} s={[.67,1,.14]}/>
    {wheelCenters.map(x => <group key={x} position={[x,.255,0]}>
      <mesh><torusGeometry args={[.222,.033,6,28]}/><meshStandardMaterial color="#34444f"/></mesh>
      <mesh><torusGeometry args={[.191,.012,5,28]}/><meshStandardMaterial color="#bccaca"/></mesh>
      {Array.from({length:8},(_,i)=>{
        const angle = i * Math.PI / 4
        return <Tube key={i} from={[0,0,0]} to={[Math.cos(angle)*.189,Math.sin(angle)*.189,0]} radius={.0055} color="#9cb1b6"/>
      })}
      <Ball p={[0,0,0]} s={[.039,.039,.044]} c={metal}/>
    </group>)}
    <Tube from={[-.47,.255,0]} to={seatPost} radius={.025} color={color}/>
    <Tube from={[-.47,.255,0]} to={crank} radius={.022} color={color}/>
    <Tube from={seatPost} to={crank} radius={.028} color={color}/>
    <Tube from={seatPost} to={steering} radius={.025} color={color}/>
    <Tube from={crank} to={steering} radius={.027} color={color}/>
    <Tube from={[.47,.255,0]} to={steering} radius={.025} color={color}/>
    <Tube from={steering} to={[.27,.735,0]} radius={.021} color={metal}/>
    <Tube from={[.27,.735,-.096]} to={[.27,.735,.096]} radius={.020} color="#384954"/>
    <Box p={[-.232,.636,0]} s={[.20,.058,.111]} c="#47515d" r={.028}/>
    <Ball p={[-.04,.26,0]} s={[.063,.063,.048]} c="#536571"/>
    <Box p={[.017,.215,.067]} s={[.09,.032,.055]} c="#3a4e58" r={.015}/>
  </group>
}

function BicycleRack(){
  return <group name="clinic-bicycle-rack" position={[-1.82,.102,4.23]}>
    <ClayBatch>
      {[-.31,.10,.51].map(z=><group key={z} position={[-.40,0,z]}>
        <Tube from={[-.116,.013,0]} to={[-.116,.33,0]} radius={.025} color={metal}/>
        <Tube from={[.116,.013,0]} to={[.116,.33,0]} radius={.025} color={metal}/>
        <mesh position={[0,.33,0]}><torusGeometry args={[.116,.025,6,18,Math.PI]}/><meshStandardMaterial color={metal}/></mesh>
        <Box p={[0,.017,0]} s={[.31,.038,.105]} c="#87999e" r={.018}/>
      </group>)}
      <Bicycle z={-.24} color="#d78c5f"/>
      <Bicycle z={.17} color="#5ca9a4"/>
    </ClayBatch>
  </group>
}

function CafeChair({ z, reverse }: { z: number; reverse: boolean }) {
  return <group position={[0,0,z]} rotation-y={reverse?Math.PI:0}>
    <Box p={[0,.34,0]} s={[.38,.075,.34]} c="#ce9b68" r={.048}/>
    <Box p={[0,.535,-.158]} s={[.37,.19,.053]} c="#bb885b" r={.023}/>
    {[-1,1].flatMap(x=>[-1,1].map(d=><Tube key={`${x}/${d}`} from={[x*.135,.025,d*.119]} to={[x*.125,d===-1?.59:.33,d*.126]} radius={.017} color={metal}/>))}
  </group>
}

function Table({ x, hot }: { x: number; hot?: boolean }) {
  return <group position={[x,0,0]}>
    <Blob p={[0,.011,0]} s={[.35,1,.35]}/>
    <Ball p={[0,.055,0]} s={[.206,.073,.206]} kind="tube" c={metal}/>
    <Ball p={[0,.337,0]} s={[.045,.59,.045]} kind="tube" c={metal}/>
    <Ball p={[0,.639,0]} s={[.358,.088,.358]} kind="tube" c="#a87350"/>
    <Ball p={[0,.685,0]} s={[.346,.029,.346]} kind="tube" c="#e5b98a"/>
    <CafeChair z={-.52} reverse={false}/>
    <CafeChair z={.52} reverse/>
    {hot ? <group position={[-.042,.699,.065]}>
      <Ball p={[0,.014,0]} s={[.105,.023,.105]} kind="tube" c="#f3ddba"/>
      <Ball p={[0,.072,0]} s={[.069,.104,.069]} kind="tube" c="#f6ebd5"/>
      <Ball p={[0,.125,0]} s={[.056,.012,.056]} kind="tube" c="#78513a"/>
      <mesh position={[.072,.078,0]}><torusGeometry args={[.034,.011,6,16]}/><meshStandardMaterial color="#f6ebd5"/></mesh>
    </group> : <Box p={[.055,.706,-.062]} s={[.17,.013,.205]} c="#5d8f88" r={.013} yaw={-.26}/>}
  </group>
}

function CoffeeSteam({ reduce }: { reduce: boolean }) {
  const wisps = useRef<(T.Mesh | null)[]>([])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const falloff = ctx.createRadialGradient(32,32,1,32,32,31)
    falloff.addColorStop(0,'rgba(255,255,255,.95)')
    falloff.addColorStop(.43,'rgba(255,255,255,.52)')
    falloff.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle = falloff
    ctx.fillRect(0,0,64,64)
    return new T.CanvasTexture(canvas)
  }, [])

  useEffect(()=>()=>texture.dispose(),[texture])
  useFrame(({ camera, clock }) => {
    wisps.current.forEach((wisp, index) => {
      if (!wisp || !(wisp.material instanceof T.MeshBasicMaterial)) return
      const phase = reduce ? .27 + index*.14 : (clock.elapsedTime*.36 + index/4) % 1
      wisp.position.set(Math.sin(phase*5)*.09*phase,phase*.64,Math.sin(phase*3)*.05)
      wisp.scale.setScalar(.128+phase*.28)
      wisp.quaternion.copy(camera.quaternion)
      wisp.material.opacity = .45 * Math.sin(phase*Math.PI) * (1-phase*.45)
    })
  })

  return <group name="coffee-steam" position={[-.692,.832,.065]}>
    {Array.from({length:4},(_,i)=><mesh key={i} ref={wisp=>{wisps.current[i]=wisp}}>
      <planeGeometry/>
      <meshBasicMaterial map={texture} color="#f7eded" transparent opacity={0} depthWrite={false} toneMapped={false}/>
    </mesh>)}
  </group>
}

export function StreetDetails({ reduce }: { reduce: boolean }) {
  return <>
    <BicycleRack/>
    <group name="cafe-patio" position={[14.38,.078,4.135]}>
      <ClayBatch>
        <Box p={[0,-.031,0]} s={[2.73,.058,1.90]} c="#e0c6a3" r={.105}/>
        <Table x={-.65} hot/>
        <Table x={.65}/>
      </ClayBatch>
      <CoffeeSteam reduce={reduce}/>
    </group>
  </>
}

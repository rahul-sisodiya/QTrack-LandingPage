import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Ball, Box, ClayBatch, type P } from './Clay'
import { street, trafficPhase, type TrafficSignal } from './streetTraffic'

const signalColors = {
  red: ['#2e2534','#ff534c'],
  amber: ['#312b29','#ffd25d'],
  green: ['#223234','#58ef99'],
} as const

export function CrossingSignals({ reduce }: { reduce: boolean }) {
  const lenses = useMemo(() => ({
    red:new T.MeshBasicMaterial({color:signalColors.red[0],toneMapped:false}),
    amber:new T.MeshBasicMaterial({color:signalColors.amber[0],toneMapped:false}),
    green:new T.MeshBasicMaterial({color:signalColors.green[0],toneMapped:false}),
  }), [])
  const previous = useRef<TrafficSignal>()
  const walk = useRef<T.Group[]>([])
  const wait = useRef<T.Group[]>([])

  useEffect(()=>()=>Object.values(lenses).forEach(material=>material.dispose()),[lenses])
  useFrame(({clock})=>{
    const { signal } = trafficPhase(clock.elapsedTime,reduce)
    if (previous.current === signal) return
    previous.current = signal
    for (const state of ['red','amber','green'] as const) {
      lenses[state].color.set(signalColors[state][state===signal?1:0])
    }
    walk.current.forEach(group=>{group.visible=signal==='red'})
    wait.current.forEach(group=>{group.visible=signal!=='red'})
  })

  const posts: {position:P;yaw:number; pedestrianYaw:number}[] = [
    {position:[street.crosswalk-.99,.095,5.08],yaw:-Math.PI/2,pedestrianYaw:0},
    {position:[street.crosswalk+1.12,.095,10.21],yaw:Math.PI/2,pedestrianYaw:Math.PI},
  ]
  return <>{posts.map(({position,yaw,pedestrianYaw},i)=><group key={i} position={position}>
    <ClayBatch>
      <Ball p={[0,.073,0]} s={[.19,.146,.19]} kind="tube" c="#657b80"/>
      <Ball p={[0,1.08,0]} s={[.054,2.16,.054]} kind="tube" c="#566e76"/>
      <Box p={[0,1.08,0]} s={[.21,.26,.17]} c="#496168" r={.033}/>
      <group rotation-y={yaw}>
        <Box p={[0,2.02,.095]} s={[.43,.79,.21]} c="#344952" r={.075}/>
        <Box p={[0,2.02,.21]} s={[.344,.684,.045]} c="#203137" r={.052}/>
        {[2.24,2.02,1.80].map(y=><Box key={y} p={[0,y+.084,.265]} s={[.277,.06,.164]} c="#2c4149" r={.024}/>)}
      </group>
      <group rotation-y={pedestrianYaw}>
        <Box p={[0,1.30,.115]} s={[.33,.345,.168]} c="#344952" r={.045}/>
        <Box p={[0,1.30,.204]} s={[.274,.288,.043]} c="#203137" r={.034}/>
      </group>
    </ClayBatch>
    <group rotation-y={yaw}>
      {(['red','amber','green'] as const).map((state,index)=><mesh key={state} position={[0,2.24-index*.22,.242]} material={lenses[state]}>
        <circleGeometry args={[.087,24]}/>
      </mesh>)}
    </group>
    <group rotation-y={pedestrianYaw} position-y={1.30}>
      <group ref={node=>{if(node)walk.current[i]=node}} visible={false}>
        <mesh position={[0,.081,.231]}><circleGeometry args={[.034,16]}/><meshBasicMaterial color="#77f3ae" toneMapped={false}/></mesh>
        {[[0,.011,.032,.09,0],[-.035,.022,.026,.087,-.67],[.035,.022,.026,.087,.67],[-.028,-.055,.029,.095,-.50],[.032,-.061,.029,.085,.48]].map(([x,y,w,h,angle],index)=>
          <mesh key={index} position={[x,y,.233]} rotation-z={angle}><planeGeometry args={[w,h]}/><meshBasicMaterial color="#77f3ae" toneMapped={false}/></mesh>)}
      </group>
      <group ref={node=>{if(node)wait.current[i]=node}}>
        <mesh position={[0,0,.233]}><planeGeometry args={[.092,.086]}/><meshBasicMaterial color="#ff776c" toneMapped={false}/></mesh>
        {[-.035,-.011,.013,.037].map((x,index)=><mesh key={x} position={[x,.044,.234]}><planeGeometry args={[.018,index===1?.078:.064]}/><meshBasicMaterial color="#ff776c" toneMapped={false}/></mesh>)}
        <mesh position={[-.046,-.019,.234]} rotation-z={.55}><planeGeometry args={[.024,.062]}/><meshBasicMaterial color="#ff776c" toneMapped={false}/></mesh>
      </group>
    </group>
  </group>)}</>
}

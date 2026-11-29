import { useLayoutEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { type Lighting } from '../story/daylight'
import { useFrame } from '@react-three/fiber'
import { laneX, street, trafficPhase } from './streetTraffic'
import { shadowGeometry, type P } from './Clay'

export type ShadowCaster = { position: P; width: number; depth: number; height: number; rounded?: boolean }

export function projectShadows(lighting: Lighting) {
  const [x,y,z] = lighting.sun
  const vector = new T.Vector2(-x/y, -z/y).multiplyScalar(lighting.shadowLength)
  return { heading:Math.atan2(vector.x,vector.y), reach:vector.length(), vector }
}

function createFalloff(shape: 'disc' | 'building') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  if (shape === 'building') {
    ctx.filter = 'blur(7px)'
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(17, 17, 94, 94, 13)
    ctx.fill()
  } else {
    const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 63)
    gradient.addColorStop(0, 'rgba(255,255,255,.92)')
    gradient.addColorStop(.54, 'rgba(255,255,255,.45)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  return new T.CanvasTexture(canvas)
}

function ShadowGroup({casters,rounded,daylight}:{casters:ShadowCaster[];rounded:boolean;daylight:Lighting}) {
  const mesh = useRef<T.InstancedMesh>(null!)
  const material = useMemo(() => new T.MeshBasicMaterial({
    map:createFalloff(rounded?'disc':'building'),
    transparent:true,
    depthWrite:false,
  }), [rounded])

  useLayoutEffect(()=>()=>{material.map?.dispose();material.dispose()},[material])

  useLayoutEffect(()=>{
    material.color.set(daylight.shadowColor)
    material.opacity=daylight.shadowOpacity*(rounded?.72:1)
    const {heading:shadowHeading,reach:shadowReach,vector:shadowVector}=projectShadows(daylight)
    const transform = new T.Object3D()
    const sine = Math.abs(Math.sin(shadowHeading)), cosine = Math.abs(Math.cos(shadowHeading))
    casters.forEach(({position:[x,y,z],width,depth,height},i)=>{
      const extension = height*shadowReach
      transform.position.set(x + shadowVector.x*height*.47,y,z + shadowVector.y*height*.47)
      transform.rotation.y = shadowHeading
      transform.scale.set((width*cosine+depth*sine)*.60,1,(depth*cosine+width*sine+extension)*.59)
      transform.updateMatrix()
      mesh.current.setMatrixAt(i,transform.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  },[casters,daylight,material,rounded])

  return <instancedMesh ref={mesh} args={[shadowGeometry,material,casters.length]} frustumCulled={false}/>
}

export function StreetShadows({casters,daylight}:{casters:ShadowCaster[];daylight:Lighting}) {
  const [buildings,trees]=useMemo(()=>[casters.filter(caster=>!caster.rounded),casters.filter(caster=>caster.rounded)],[casters])
  return <><ShadowGroup casters={buildings} rounded={false} daylight={daylight}/><ShadowGroup casters={trees} rounded daylight={daylight}/></>
}

export const lampArmReach = .53
export function towardRoad(z: number) {
  return z < (street.laneCenters[0] + street.laneCenters[1]) / 2 ? 1 : -1
}

export function NightLamps({positions,active}:{positions:P[];active:boolean}) {
  const glass = useRef<T.InstancedMesh>(null!)
  const pools = useRef<T.InstancedMesh>(null!)
  const geometry=useMemo(()=>active?new T.BoxGeometry(.22,.033,.165):null,[active])
  const glow=useMemo(()=>active?new T.MeshBasicMaterial({color:'#ffe2a3',toneMapped:false}):null,[active])
  const pool=useMemo(()=>active?new T.MeshBasicMaterial({
    color:'#eab66e', map:createFalloff('disc'),transparent:true,depthWrite:false,
    opacity:.27, blending:T.AdditiveBlending,
  }):null,[active])

  useLayoutEffect(()=>{
    if(!active)return
    const transform=new T.Object3D()
    positions.forEach(([x,y,z],i)=>{
      const direction=towardRoad(z)
      transform.position.set(x,y+1.661,z+direction*lampArmReach)
      transform.rotation.y=-direction*Math.PI/2
      transform.updateMatrix()
      glass.current.setMatrixAt(i,transform.matrix)
      transform.position.set(x,.116,z+direction*1.60)
      transform.scale.set(1.60,1,1.23)
      transform.updateMatrix()
      pools.current.setMatrixAt(i,transform.matrix)
      transform.scale.setScalar(1)
    })
    glass.current.instanceMatrix.needsUpdate=true
    pools.current.instanceMatrix.needsUpdate=true
    return ()=>{geometry?.dispose();glow?.dispose();pool?.map?.dispose();pool?.dispose()}
  },[active,geometry,glow,pool,positions])

  if(!geometry||!glow||!pool)return null
  return <>
    <instancedMesh ref={glass} args={[geometry,glow,positions.length]} frustumCulled={false}/>
    <instancedMesh ref={pools} args={[shadowGeometry,pool,positions.length]} frustumCulled={false}/>
  </>
}


export function ClinicGlow() {
  const windowGlow = useMemo(() => createFalloff('building'), [])
  const floorGlow = useMemo(() => createFalloff('disc'), [])
  useLayoutEffect(() => () => { windowGlow.dispose(); floorGlow.dispose() }, [windowGlow, floorGlow])

  return <group name="clinic-night-glow">
    {[-3.64,3.94].map((x,index)=><mesh key={x} position={[x,1.95,3.308]}>
      <planeGeometry args={[index === 0 ? 4.35 : 3.69,1.58]}/>
      <meshBasicMaterial map={windowGlow} color="#ffce95" transparent depthWrite={false} toneMapped={false} opacity={.58}/>
    </mesh>)}
    <mesh position={[.35,1.56,3.363]}>
      <planeGeometry args={[2.93,2.44]}/>
      <meshBasicMaterial map={windowGlow} color="#ffdbab" transparent depthWrite={false} toneMapped={false} opacity={.49}/>
    </mesh>
    <mesh position={[.35,.29,4.07]} scale={[1.23,1,.61]} geometry={shadowGeometry}>
      <meshBasicMaterial map={floorGlow} color="#ffd488" transparent depthWrite={false} blending={T.AdditiveBlending} opacity={.37}/>
    </mesh>
    <mesh position={[.35,.114,4.65]} scale={[1.55,1,1.17]} geometry={shadowGeometry}>
      <meshBasicMaterial map={floorGlow} color="#ffbd72" transparent depthWrite={false} blending={T.AdditiveBlending} opacity={.27}/>
    </mesh>
  </group>
}

function beamFalloff() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const context=canvas.getContext('2d')!
  const fade=context.createLinearGradient(0,0,0,122)
  fade.addColorStop(0,'rgba(255,255,255,0)')
  fade.addColorStop(.17,'rgba(255,255,255,.88)')
  fade.addColorStop(.63,'rgba(255,255,255,.34)')
  fade.addColorStop(1,'rgba(255,255,255,0)')
  context.fillStyle=fade
  context.filter='blur(7px)'
  context.beginPath()
  context.moveTo(42,1)
  context.lineTo(86,1)
  context.lineTo(116,117)
  context.lineTo(12,117)
  context.closePath()
  context.fill()
  return new T.CanvasTexture(canvas)
}

export function CarHeadlights({ reduce }: { reduce: boolean }) {
  const pairs=useRef<T.InstancedMesh>(null!)
  const beams=useRef<T.InstancedMesh>(null!)
  const transform=useMemo(()=>new T.Object3D(),[])
  const lens=useMemo(()=>new T.BoxGeometry(.236,.110,.025),[])
  const light=useMemo(()=>new T.MeshBasicMaterial({color:'#fff3d2',toneMapped:false}),[])
  const spill=useMemo(()=>new T.MeshBasicMaterial({
    color:'#ffe6ae',map:beamFalloff(),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:.37,
  }),[])

  useLayoutEffect(()=>()=>{lens.dispose();light.dispose();spill.map?.dispose();spill.dispose()},[lens,light,spill])

  useFrame(({clock,camera})=>{
    if(!pairs.current||!beams.current)return
    const {distance}=trafficPhase(clock.elapsedTime,reduce)
    let lights=0, pools=0
    for(let i=0;i<street.carsPerLane*2;i++){
      const lane=i<street.carsPerLane?0:1
      const direction=lane===0?1:-1
      const x=laneX(i,distance), z=street.laneCenters[lane]
      if(transform.position.set(x,.077,z).distanceToSquared(camera.position)>64*64)continue
      transform.rotation.set(0,direction*Math.PI/2,0)
      transform.scale.setScalar(1)
      for(const side of [-1,1]){
        transform.position.set(x+direction*1.107,.507,z+side*.406)
        transform.updateMatrix()
        pairs.current.setMatrixAt(lights++,transform.matrix)
      }
      transform.position.set(x+direction*2.34,.118,z)
      transform.scale.set(.79,1,1.25)
      transform.updateMatrix()
      beams.current.setMatrixAt(pools++,transform.matrix)
    }
    pairs.current.count=lights
    beams.current.count=pools
    pairs.current.instanceMatrix.needsUpdate=true
    beams.current.instanceMatrix.needsUpdate=true
  })

  return <>
    <instancedMesh ref={pairs} args={[lens,light,street.carsPerLane*4]} frustumCulled={false}/>
    <instancedMesh ref={beams} args={[shadowGeometry,spill,street.carsPerLane*2]} frustumCulled={false}/>
  </>
}

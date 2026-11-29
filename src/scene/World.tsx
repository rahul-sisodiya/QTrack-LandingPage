import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import * as T from 'three'
import { chapters } from '../story/chapters'
import { markColors, theme } from '../story/theme'
import { lighting, type DayPart, type Lighting } from '../story/daylight'
import { CarHeadlights, ClinicGlow, NightLamps, StreetShadows, lampArmReach, projectShadows, towardRoad, type ShadowCaster } from './StreetLighting'
import { Clouds, SkyLight } from './Clouds'
import { StreetDetails } from './StreetDetails'
import { WaitingCrowd } from './WaitingCrowd'
import { street, trafficPhase, laneX } from './streetTraffic'
import { CrossingSignals } from './CrossingSignals'
import { useStory } from '../store'
import { Ball, Blob, Box, ClayBatch, Gate, Label, Person, Phone, ball, getShadowMaterial, shadowGeometry, type P } from './Clay'

const points=(key:'eye'|'at')=>new T.CatmullRomCurve3(chapters.map(ch=>new T.Vector3(...ch[key])))
const eye=points('eye'), target=points('at')
const locations:P[]=[[-10,.15,3.5],[-8,.15,9.62],[9,.15,5.72],[10,.15,-2.7],[-10,.15,-2.62]]
const branchPoints:P[][]=[
  [[-8,.22,9.62],[-7.2,.22,7.7],[-5.2,.22,7.2]],
  [[9,.22,5.72],[6.7,.22,6.4],[3,.22,7.2],[0,.22,6.4]],
  [[10,.22,-2.7],[8.75,.22,-1.8],[8.72,.22,4.82],[5,.22,5.22],[.3,.22,3.9]],
  [[-10,.22,-2.62],[-7.15,.22,-2.7],[-6.38,.22,-.8],[-6.4,.22,5.38],[-3,.22,7.4]],
]
const route=new T.CatmullRomCurve3([new T.Vector3(-10,.25,3.6),new T.Vector3(-8,.25,6.6),new T.Vector3(-3,.25,7.4),new T.Vector3(0,.25,6.4),new T.Vector3(.3,.25,3.9)])
const walk:P[]=[[-9,.08,5],[-5,.08,7],[0,.08,6],[.7,.12,3.5],[2,.16,.25],[4.33,.16,-1.94]]
const roomX=[-.2,2.45,5.1]
const portraitDistance=[.48,0,.69,.48,.27,.27,.59,.48]
const portraitLift=[.20,.15,.085,.21,.13,.13,.17,.21]
const landscapeShift=[.19,.22,.17,.20,.23,.23,.19,.2]
const hold=[.28,.39,.53,.36,.39,.68,.41,1]
const phoneClose=new T.Vector3(-10,1.75,5.25)
const circle = Math.PI*2
const limit=(v:number)=>T.MathUtils.clamp(v,0,1)
const playedChapters = new Set([2, 4, 5])
function ScenePlayback({reduce}:{reduce:boolean}) {
  const previous=useRef(0)
  const stillFor=useRef(0)
  useFrame((_,dt)=>{
    const state=useStory.getState()
    const chapter=Math.floor(state.time)
    const moved=Math.abs(state.time-previous.current)>.0003
    const backwards=state.time<previous.current-.0003
    const changed=Math.floor(previous.current)!==chapter
    stillFor.current=moved?0:stillFor.current+dt
    let actionTime=state.time
    if(!reduce&&!changed&&!backwards&&playedChapters.has(chapter)){
      actionTime=Math.max(state.time,state.actionTime)
      if(stillFor.current>.2){
        const end=chapter+.86
        if(actionTime<end)actionTime=Math.min(end,actionTime+Math.min(dt,.05)*.22)
      }
    }
    previous.current=state.time
    if(actionTime!==state.actionTime)useStory.setState({actionTime})
  },-1)
  return null
}
function Rig({reduce,ready,fail}:{reduce:boolean;ready:()=>void;fail:()=>void}) {
  const {camera,gl,setDpr,viewport}=useThree()
  const backPressure=useRef(0)
  const start=useRef(performance.now())
  const lastDprChange=useRef(0)
  const look=useMemo(()=>new T.Vector3(),[]), point=useMemo(()=>new T.Vector3(),[]), shift=useMemo(()=>new T.Vector3(),[])
  const pointer=useRef({x:0,y:0}), sway=useRef({x:0,y:0}), metrics=useRef({frames:0,seconds:0})
  const painted=useRef(false)
  const signal=useRef(ready), failure=useRef(fail)
  signal.current=ready;failure.current=fail
  useEffect(()=>{
    const move=(e:PointerEvent)=>{pointer.current.x=e.clientX/window.innerWidth-.5;pointer.current.y=e.clientY/window.innerHeight-.5}
    const lost=(e:Event)=>{e.preventDefault();failure.current()}
    window.addEventListener('pointermove',move)
    gl.domElement.addEventListener('webglcontextlost',lost)
    return ()=>{window.removeEventListener('pointermove',move);gl.domElement.removeEventListener('webglcontextlost',lost)}
  },[gl])
  useFrame(({size},dt)=>{
    if (!painted.current && gl.info.render.frame > 0) {
      painted.current = true
      signal.current()
    }
    const t=useStory.getState().time, i=Math.min(7,Math.floor(t)), f=t-i
    // Keep travelling across the section boundary before settling into the next shot.
    const arrival = reduce ? .12 : .24
    const incoming = i > 0 && f < arrival
    const from = incoming ? i - 1 : i
    const next = Math.min(7, from + 1)
    const departure = reduce ? .57 : hold[from]
    const local = incoming ? 1 + f : f
    const travel = next === from ? 0 : T.MathUtils.smootherstep(local, departure, 1 + arrival)
    const k = (from + travel) / 7
    const across = (values: number[]) => T.MathUtils.lerp(values[from], values[next], travel)
    eye.getPoint(k,point)
    target.getPoint(k,look)
    if(i===2){
      const zoom=T.MathUtils.smoothstep(f,.23,.4)*(1-T.MathUtils.smoothstep(f,.48,.85))
      point.lerp(phoneClose,zoom*(reduce?.11:.36))
    }
    const mobile=size.width/size.height<.85
    shift.copy(look).sub(point).normalize().cross(camera.up).normalize()
    if(mobile){
      point.addScaledVector(shift,-.15)
      point.lerp(look,-across(portraitDistance))
      look.x-=.13*(from===2?1-travel:next===2?travel:0)
      look.y-=point.distanceTo(look)*across(portraitLift)
    }else{
      const offset = (chapter: number) => (chapters[chapter].side === 'left' ? -1 : 1) * landscapeShift[chapter]
      look.addScaledVector(shift,point.distanceTo(look)*T.MathUtils.lerp(offset(from),offset(next),travel))
      if(!reduce){
        sway.current.x=T.MathUtils.damp(sway.current.x,pointer.current.x,4,dt)
        sway.current.y=T.MathUtils.damp(sway.current.y,pointer.current.y,4,dt)
        point.addScaledVector(shift,sway.current.x*.17)
        point.y-=sway.current.y*.15
      }
    }
    camera.position.copy(point);camera.lookAt(look)
    metrics.current.frames++;metrics.current.seconds+=dt
    if(metrics.current.seconds>=1){
      const {frames,seconds}=metrics.current
      const fps=Math.round(frames/seconds)
      useStory.setState({fps,draws:gl.info.render.calls,triangles:gl.info.render.triangles})
      backPressure.current=fps<44?backPressure.current+1:0
      const now=performance.now()
      if(now-start.current>3300&&now-lastDprChange.current>4200&&backPressure.current>=2&&viewport.dpr>.86){
        setDpr(Math.max(.85,viewport.dpr*.87))
        lastDprChange.current=now
        backPressure.current=0
      }
      metrics.current={frames:0,seconds:0}
    }
  })
  return null
}
const finaleMark = {
  position: [.35,5.53,1.56] as P,
  yaw: -.41,
  start: -Math.PI/15,
  arc: 175/34,
  plus: [.715,-.738,0] as P,
}

function Q({p,reduce,dark,finale=false}:{p:P;reduce:boolean;dark:boolean;finale?:boolean}) {
  const colors=markColors[dark?'dark':'light']
  const ref=useRef<T.Group>(null!)
  useFrame(({clock})=>{
    const t=useStory.getState().time
    if (!ref.current) return
    ref.current.rotation.y=finale?finaleMark.yaw:-.34+(reduce?0:Math.sin(clock.elapsedTime*.8)*.29)+t*.04
    ref.current.position.y=p[1]+(reduce||finale?0:Math.sin(clock.elapsedTime*1.4)*.16)
    if(finale)ref.current.scale.setScalar(1.08*T.MathUtils.smoothstep(t,7.16,7.55))
  })
  return <group ref={ref} position={p}>
      <mesh rotation-z={finaleMark.start}>
        <torusGeometry args={[1,4/34,12,64,finaleMark.arc]}/>
        <meshBasicMaterial color={colors.ring} toneMapped={false} fog={false}/>
      </mesh>
      {[finaleMark.start,finaleMark.start+finaleMark.arc].map(angle=>
        <mesh key={angle} position={[Math.cos(angle),Math.sin(angle),0]}>
          <sphereGeometry args={[4/34,12,10]}/>
          <meshBasicMaterial color={colors.ring} toneMapped={false} fog={false}/>
        </mesh>)}
      <group position={finaleMark.plus}>
        {[0,Math.PI/2].map(rotation=><mesh key={rotation} rotation-z={rotation}>
          <capsuleGeometry args={[2.5/34,12/34,6,14]}/>
          <meshBasicMaterial color={colors.plus} toneMapped={false} fog={false}/>
        </mesh>)}
      </group>
  </group>
}
function TreeTrunk({p,s}:{p:P;s:number}) {
  return <group position={p} scale={s}>
    <Blob p={[.1,.018,.1]} s={[.65,.018,.46]}/>
    <Ball kind="tube" p={[0,.5,0]} s={[.13,1,.13]} c="#aa8163"/>
  </group>
}
function TreeCanopies({reduce}:{reduce:boolean}) {
  const mesh=useRef<T.InstancedMesh>(null!)
  const dummy=useMemo(()=>new T.Object3D(),[])
  const geometry=useMemo(()=>new T.SphereGeometry(1,18,12),[])
  const initialized=useRef(false)
  useFrame(({clock})=>{
    if(!mesh.current || (reduce && initialized.current)) return
    trees.forEach(([x,y,z],i)=>{
      const size=treeSize(i), wave=reduce?0:Math.sin(clock.elapsedTime*1.7+i*1.1)*.065
      for(let lobe=0;lobe<2;lobe++){
        const small=lobe===1
        dummy.position.set(x+size*((small?-.26:0)+wave),y+size*(small?1.24:1.38),z+size*(small?.13:0))
        dummy.scale.set(size*(small?.44:.67),size*(small?.52:.87),size*(small?.45:.61))
        dummy.rotation.z=wave
        dummy.updateMatrix()
        const index=i*2+lobe
        mesh.current.setMatrixAt(index,dummy.matrix)
        if(!initialized.current)mesh.current.setColorAt(index,new T.Color(small?'#a5c8ad':'#88b7a2'))
      }
    })
    mesh.current.instanceMatrix.needsUpdate=true
    initialized.current=true
  })
  useEffect(()=>()=>{geometry.dispose()},[geometry])
  useEffect(()=>{initialized.current=false},[reduce])
  return <instancedMesh ref={mesh} args={[geometry,undefined,trees.length*2]} frustumCulled={false}><meshStandardMaterial roughness={.9}/></instancedMesh>
}
function Gable({p,w,d,wall,roof}:{p:P;w:number;d:number;wall:string;roof:string}) {
  const face=useMemo(()=>{
    const shape=new T.Shape()
    shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,.66);shape.closePath()
    return new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false})
  },[w,d])
  useEffect(()=>()=>face.dispose(),[face])
  return <group position={p}>
    <mesh position={[0,0,-d/2]} geometry={face}><meshStandardMaterial color={wall}/></mesh>
    {[-1,1].map(side=><group key={side} position={[side*w/4,.345,0]} rotation-z={-side*Math.atan2(.66,w/2)}>
      <Box s={[Math.hypot(w/2,.66)+.19,.12,d+.22]} c={roof} r={.035}/>
      {[-1,1].map(end=><Box key={end} p={[0,-.045,end*(d+.18)/2]} s={[Math.hypot(w/2,.66)+.19,.093,.045]} c="#f6eee0" r={.012}/>)}
    </group>)}
  </group>
}
function House({p,c,windowColor,shop=false}:{p:P;c:string;windowColor:string;shop?:boolean}) {
  return <group position={p}>
    <Box p={[0,.11,0]} s={[3.75,.22,3.2]} c={theme.sand}/>
    <Box p={[0,1.12,0]} s={[3.23,2.04,2.78]} c={c} r={.13}/>
    {shop?<>
      <Box p={[0,2.23,0]} s={[3.54,.32,3.03]} c={theme.teal} r={.12}/>
      <Box p={[0,2.39,0]} s={[3.21,.035,2.68]} c="#6eaba8"/>
      <Box p={[.91,2.53,-.55]} s={[.53,.26,.56]} c="#b9ccca"/>
      {[0,1,2,3,4,5,6].map(i=><Box key={i} p={[-1.40+i*.36,1.89,1.60]} s={[.358,.085,.44]} c={i%2?'#fff1da':'#57b8ad'} yaw={0}/>)}
    </>:<>
      <Gable p={[0,2.12,0]} w={3.26} d={2.78} wall={c} roof={c==='#d9e5f3'?'#60859d':'#b67e69'}/>
      <Box p={[.94,2.54,-.6]} s={[.35,.57,.36]} c="#98796c" r={.03}/>
      <Box p={[.94,2.83,-.6]} s={[.45,.11,.44]} c="#e9d9cb"/>
    </>}
    <Box p={[.91,.62,1.414]} s={[.68,1.08,.076]} c="#f5f0e2"/>
    <Box p={[.91,.64,1.462]} s={[.53,.91,.025]} c="#739eaf" r={.035}/>
    <Box p={[1.08,.61,1.482]} s={[.08,.027,.016]} c="#ead6a2"/>
    {[-1,0].map(x=><group key={x} position={[x,1.33,1.404]}>
      <Box s={[.73,.84,.07]} c="#fbf1df"/>
      <Box p={[0,0,.04]} s={[.58,.69,.02]} c={windowColor}/>
      <Box p={[0,0,.054]} s={[.034,.68,.023]} c="#f9f5e9"/>
      <Box p={[0,-.43,.07]} s={[.82,.085,.18]} c="#f7efdf"/>
    </group>)}
    {shop&&<Label p={[-.43,2.07,1.531]} text="Coffee" w={1.3} h={.28} bg="#f9e8c8" size={124}/>}
  </group>
}
function Car({p,c,yaw=0,shadow=true,detail=true}:{p:P;c:string;yaw?:number;shadow?:boolean;detail?:boolean}) {
  return <group position={p} rotation-y={yaw}>
    {shadow&&<Blob p={[0,.028,0]} s={[.79,.025,1.14]}/>}
    <Box p={[0,.42,0]} s={[1.27,.48,2.18]} c={c} r={detail?.20:.095}/>
    <Box p={[0,.68,-.13]} s={[1.07,.44,1.15]} c="#638896" r={detail?.19:.095}/>
    <Box p={[0,.90,-.15]} s={[1.01,.085,.95]} c={c} r={.1}/>
    {detail&&<Box p={[0,.54,1.085]} s={[.52,.096,.039]} c="#4b5b65" r={.023}/>}
    <Box p={[0,.27,-1.08]} s={[1.07,.09,.09]} c="#dbe4e4" r={.035}/>
    {[-1,1].map(side=><group key={side} position={[side*.545,0,0]}>
      {detail&&<><Box p={[0,.71,-.15]} s={[.038,.28,.07]} c={c} r={.018}/>
      <Box p={[side*.12,.64,.29]} s={[.17,.086,.15]} c={c} r={.043}/>
      <Box p={[side*.097,.53,-.34]} s={[.02,.024,.15]} c="#455e69" r={.010}/></>}
      {[-.68,.68].map(z=><group key={z} position={[side*.055,.233,z]} rotation-z={Math.PI/2}>
        <Ball p={[0,0,0]} s={[.23,.142,.23]} kind="tube" c="#313e4a"/>
        <Ball p={[0,-side*.077,0]} s={[.116,.03,.116]} kind="tube" c="#b9c9cc"/>
      </group>)}
      <Box p={[-side*.139,.43,1.083]} s={[.25,.124,.041]} c="#fff3d4" r={.041}/>
      <Box p={[-side*.133,.44,-1.081]} s={[.22,.114,.041]} c="#b84440" r={.036}/>
    </group>)}
  </group>
}
function Planter({p,variant=0}:{p:P;variant?:number}) {
  return <group position={p}>
    <Box p={[0,.16,0]} s={[.94,.31,.66]} c={variant?'#e4bc9c':'#f8f1df'} r={.12}/>
    <Box p={[0,.31,0]} s={[.81,.06,.57]} c="#716451" r={.08}/>
    {[-1,0,1].map((column)=><group key={column} position={[column*.235,.36,-.02]}>
      <Ball p={[0,.13,0]} s={[.15,.20+Math.abs(column)*.04,.15]} c={column===0?'#4d9380':'#74aa86'}/>
      <Ball p={[.035,.24,.055]} s={[.052,.056,.046]} c={variant?'#f1c575':'#e9ab97'}/>
    </group>)}
  </group>
}
function Lamp({p}:{p:P}) {
  return <group position={p}>
    <Ball p={[0,.05,0]} s={[.20,.10,.20]} kind="tube" c="#527386"/>
    <Ball p={[0,.89,0]} s={[.043,1.78,.043]} kind="tube" c="#527386"/>
    <group rotation-y={-towardRoad(p[2])*Math.PI/2}>
      <Box p={[.24,1.78,0]} s={[.54,.075,.067]} c="#527386"/>
      <Box p={[lampArmReach,1.73,0]} s={[.27,.105,.20]} c="#d3e5e4"/>
      <Box p={[lampArmReach,1.675,0]} s={[.21,.026,.156]} c="#fff2c8"/>
    </group>
  </group>
}
const trafficColors = ['#e5b064','#709eb0','#c98772','#8c9bbb','#ddc9ae','#5da297','#ae827e','#a8b3cc','#c49c64','#80a5b3']
function StreetTraffic({reduce,daylight}:{reduce:boolean;daylight:Lighting}) {
  const {heading:shadowHeading,reach:shadowReach,vector:shadowVector}=useMemo(()=>projectShadows(daylight),[daylight])
  const templates=useRef<T.Group[]>([])
  const models=useRef<T.Mesh[]>([])
  const levels=useRef<T.BufferGeometry[][]>([])
  const shadows=useRef<T.InstancedMesh>(null!)
  const shadowPose=useMemo(()=>new T.Object3D(),[])
  const cars=useRef<T.Group[]>([])
  useLayoutEffect(()=>{
    const sources=templates.current.map(group=>{
      let source:T.Mesh|undefined
      group.traverse(node=>{if(node instanceof T.Mesh&&node.visible)source=node})
      return source
    })
    if(sources.length!==2||!sources[0]||!sources[1])return
    const material=sources[0].material
    const levelsByColor=sources.map(source=>trafficColors.map(color=>{
      const geometry=source!.geometry.clone()
      const colors=geometry.getAttribute('color')
      const paint=new T.Color(color)
      for(let i=0;i<colors.count;i++){
        if(colors.getX(i)>.999&&colors.getY(i)>.999&&colors.getZ(i)>.999)colors.setXYZ(i,paint.r,paint.g,paint.b)
      }
      return geometry
    }))
    levels.current=levelsByColor
    const placed=cars.current.map((car,i)=>{
      const mesh=new T.Mesh(levelsByColor[0][i%trafficColors.length],material)
      car.add(mesh)
      return mesh
    })
    models.current=placed
    return ()=>{
      placed.forEach(mesh=>mesh.removeFromParent())
      levelsByColor.flat().forEach(geometry=>geometry.dispose())
      models.current=[]
    }
  },[])
  useFrame(({clock,camera})=>{
    const {distance}=trafficPhase(clock.elapsedTime,reduce)
    let shadowIndex=0
    cars.current.forEach((car,i)=>{
      const lane=Math.floor(i/street.carsPerLane)
      car.position.set(laneX(i,distance),.077,street.laneCenters[lane])
      const distanceSquared=car.position.distanceToSquared(camera.position)
      car.visible=distanceSquared<96*96
      if(car.visible && shadows.current){
        shadowPose.position.copy(car.position)
        shadowPose.position.x+=shadowVector.x*.23
        shadowPose.position.z+=shadowVector.y*.23
        shadowPose.position.y+=.012
        shadowPose.rotation.y=shadowHeading
        shadowPose.scale.set(.85+Math.abs(Math.sin(shadowHeading))*.20,1,.82+shadowReach*.48)
        shadowPose.updateMatrix()
        shadows.current.setMatrixAt(shadowIndex++,shadowPose.matrix)
      }
      if(models.current[i]){
        const desired=levels.current[distanceSquared>37*37?1:0][i%trafficColors.length]
        if(models.current[i].geometry!==desired)models.current[i].geometry=desired
      }
    })
    if(shadows.current){
      shadows.current.count=shadowIndex
      shadows.current.instanceMatrix.needsUpdate=true
    }
  })
  return <>
    <instancedMesh ref={shadows} args={[shadowGeometry,getShadowMaterial(),street.carsPerLane*2]} frustumCulled={false}/>
    {[true,false].map((detail,i)=><group key={i} ref={node=>{if(node)templates.current[i]=node}} visible={false}>
      <ClayBatch><Car p={[0,0,0]} c="#ffffff" shadow={false} detail={detail}/></ClayBatch>
    </group>)}
    {Array.from({length:street.carsPerLane*2},(_,i)=>
      <group key={i} ref={node=>{if(node)cars.current[i]=node}} rotation-y={i<street.carsPerLane?Math.PI/2:-Math.PI/2}/>)}
  </>
}
function Ducks({reduce}:{reduce:boolean}) {
  const birds=useRef<T.Group[]>([])
  const feet=useRef<T.Group[][]>([])
  useFrame(({clock},dt)=>{
    const {seconds,laps}=trafficPhase(clock.elapsedTime,reduce)
    const direction=laps%2===0?1:-1
    birds.current.forEach((bird,i)=>{
      const progress=T.MathUtils.smootherstep(seconds,.16+i*.28,5.40+i*.26)
      const south=direction>0?progress:1-progress
      const stroll=T.MathUtils.clamp((seconds-street.crossingDuration)/13.8,0,1)
      const along=1.64*Math.sin(Math.PI*stroll)**2
      const crossing=progress>0&&progress<1
      const moving=crossing || (seconds>street.crossingDuration&&stroll<1)
      const yaw=crossing?(direction>0?0:Math.PI):(stroll<.5?.5*Math.PI:-.5*Math.PI)
      const delta=T.MathUtils.euclideanModulo(yaw-bird.rotation.y+Math.PI,2*Math.PI)-Math.PI
      bird.rotation.y+=delta*(reduce?1:1-Math.exp(-dt*7))
      const gait=clock.elapsedTime*15-i*1.1
      const step=reduce||!moving?0:Math.sin(gait)
      bird.position.set(street.crosswalk+along+[0,.49,-.49][i],.106+Math.abs(step)*.025,5.48+south*4.65+i*.11)
      bird.rotation.z=step*.062
      feet.current[i]?.forEach((foot,j)=>{
        foot.rotation.x=step*(j===0?-.42:.42)
      })
    })
  })
  return <>{[1.52,.91,.78].map((size,i)=>{
    const adult=i===0, feather=adult?'#fff2ce':'#f6c15f', wing=adult?'#f1d994':'#e7a346'
    return <group key={i} ref={node=>{if(node)birds.current[i]=node}} scale={size}>
      <Blob p={[0,.013,0]} s={[.20,.02,.32]}/>
      <ClayBatch>
        <Ball p={[0,.205,-.035]} s={[.20,.163,.30]} c={feather}/>
        <Ball p={[0,.265,-.245]} s={[.107,.083,.174]} c={wing}/>
        <Ball p={[0,.327,.128]} s={[.128,.173,.126]} c={feather}/>
        <Ball p={[0,.459,.176]} s={[.137,.145,.129]} c={feather}/>
        <Ball p={[0,.419,.301]} s={[.098,.044,.103]} c="#e8913c"/>
        <Ball p={[0,.387,.298]} s={[.09,.026,.090]} c="#ce752e"/>
        {[-1,1].map(side=><group key={side}>
          <Ball p={[side*.146,.243,-.072]} s={[.086,.097,.194]} c={wing}/>
          <Ball p={[side*.191,.257,-.100]} s={[.049,.055,.127]} c={feather}/>
          <Ball p={[side*.105,.481,.238]} s={[.028,.029,.022]} c="#2c3440"/>
          <Ball p={[side*.115,.491,.252]} s={[.008,.008,.006]} c="#fff"/>
        </group>)}
        {adult&&<>
          <Ball p={[0,.572,.163]} s={[.174,.035,.155]} kind="tube" c="#df9a36"/>
          <Ball p={[0,.597,.157]} s={[.135,.086,.122]} c="#ffd36b"/>
          <Box p={[0,.624,.165]} s={[.035,.063,.206]} c="#f3ac45" r={.016}/>
        </>}
      </ClayBatch>
      {[-1,1].map((side,j)=><group key={side} position={[side*.076,.075,.066]} ref={node=>{
        if(node)(feet.current[i]??=[])[j]=node
      }}>
        <ClayBatch>
          <Box p={[0,0,.012]} s={[.042,.118,.036]} c="#da8733" r={.018}/>
          <Ball p={[0,-.044,.047]} s={[.064,.024,.083]} c="#eb9e42"/>
        </ClayBatch>
      </group>)}
    </group>
  })}</>
}
const trees:P[]=[[-13,0,2],[-12,0,-4],[13,0,3],[11.5,0,10.6],[-6,0,-7],[-2,0,-7],[7,0,-7],[13,0,-5],[-14,0,10.5],[6,0,10.5],[-4,0,11.1],[15.5,0,10.6]]
const lampPositions:P[]=[
  ...[-23.5,-17.5,-12.1,-7.4,-3.5,4.9,8.5,12.7,18.2,23.5].map(x=>[x,.10,5.04] as P),
  ...[-20.4,-11.4,-7.1,-2.4,4.2,8.5,13.1,19.2].map(x=>[x,.10,10.15] as P),
]
const casters:ShadowCaster[]=[
  {position:[0,.114,-.85],width:12.35,depth:8.60,height:3.8},
  {position:[-10,.111,2.08],width:4.17,depth:3.7,height:2.82},
  {position:[11,.113,4.3],width:3.55,depth:2.94,height:2.36},
  {position:[-7.7,.111,-4.7],width:3.45,depth:2.85,height:2.65},
  {position:[11,.111,-4.3],width:3.45,depth:2.85,height:2.65},
  {position:[-11,.111,-4.3],width:3.45,depth:2.85,height:2.65},
  ...trees.map(([x,,z])=>({position:[x,.112,z] as P,width:1.12,depth:1.1,height:1.6,rounded:true})),
  ...lampPositions.map(([x,,z])=>({position:[x,.113,z] as P,width:.14,depth:.13,height:1.68,rounded:true})),
]
const treeSize=(index:number)=>.68+index%3*.17
function sidewalkRoute(z:number):P[] {
  // Only the ends curve, well outside the shot. Keep the two walking streams separate.
  return [[-88,.105,z],[-24,.105,z],[-6,.105,z],[6,.105,z],[24,.105,z],[88,.105,z],
    [90,.105,z+.215],[88,.105,z+.43],[24,.105,z+.43],[6,.105,z+.43],[-6,.105,z+.43],[-24,.105,z+.43],[-88,.105,z+.43],[-90,.105,z+.215]]
}
const sidewalkRoutes=[sidewalkRoute(5.40),sidewalkRoute(5.40),sidewalkRoute(9.36)]
function Neighbors({reduce}:{reduce:boolean}) {
  return <>{sidewalkRoutes.map((path,i)=><Person key={i} p={path[0]} path={path} ambient routeOffset={[.255,.241,.739][i]} speed={[1.27,1.09,1.38][i]} motion="walk" skin={theme.skin[i]} c={theme.clothes[[0,1,4][i]]} scale={.79} variant={i===2?3:i} reduce={reduce}/>)}</>
}

function City({daylight}:{daylight:Lighting}) {
  const {city,window:windowColor}=daylight
  return <>
    <Box p={[0,-.49,0]} s={[street.roadHalfWidth*2,.76,24]} c={city.foundation} r={.36}/>
    <Box p={[0,-.087,0]} s={[street.roadHalfWidth*2-.4,.17,23]} c={city.grass} r={.22}/>
    <Box p={[0,.04,7.6]} s={[street.roadHalfWidth*2,.075,2.84]} c={city.road}/>
    <Box p={[8.65,.044,2.5]} s={[2.35,.08,6.55]} c={city.road}/>
    <Box p={[9.42,.046,1.4]} s={[4.68,.089,2.86]} c={city.road}/>
    <Box p={[0,.066,9.65]} s={[street.roadHalfWidth*2,.084,.76]} c={city.paving}/>
    <Box p={[0,.065,5.8]} s={[street.roadHalfWidth*2,.08,.73]} c={city.paving}/>
    {Array.from({length:95},(_,i)=><Box key={i} p={[-108.1+i*2.3,.084,7.60]} s={[.82,.027,.064]} c="#e9eee9"/>)}
    <group position={[street.crosswalk,.104,7.6]}>{Array.from({length:7},(_,i)=><Box key={i} p={[0,0,(i-3)*.375]} s={[1.26,.025,.195]} c="#f3f3e5" r={.025}/>)}</group>
    <Box p={[street.crosswalk-1.43,.10,street.laneCenters[0]]} s={[.099,.02,1.24]} c="#eef3e8" r={.01}/>
    <Box p={[street.crosswalk+1.43,.10,street.laneCenters[1]]} s={[.099,.02,1.24]} c="#eef3e8" r={.01}/>
    {lampPositions.map(p=><Lamp key={p.join(",")} p={p}/>)}
    {[-4.75,-2.98,2.82,4.63].map((x,i)=><Planter key={x} p={[x,.12,4.25]} variant={i%2}/>)}
    {[-1,1].map(x=><House windowColor={windowColor} key={x} p={[x*11,.02,-4.3]} c={x>0?city.accentHouse:city.warmHouse}/>)}
    <House windowColor={windowColor} p={[11,.02,4.3]} c={city.shop} shop/>
    <House windowColor={windowColor} p={[-7.7,.02,-4.7]} c={city.coolHouse}/>
    {[-1,1].flatMap(side=>[17.6,22.1,27.3,34.1].map((x,i)=>
      <House windowColor={windowColor} key={side*x} p={[side*x,.02,i%2?1.25:2.15]} c={i%2?city.coolHouse:city.accentHouse}/>))}
    <Car p={[10.15,.09,1.3]} c={theme.brick} yaw={Math.PI/2}/>
    <Box p={[10.1,.096,.52]} s={[2.65,.018,.047]} c="#f5f3df"/>
    <Box p={[10.1,.096,2.06]} s={[2.65,.018,.047]} c="#f5f3df"/>
    {trees.map((p,i)=><TreeTrunk key={i} p={p} s={treeSize(i)}/>)}
  </>
}
type CutawayWindow=[number,number,number,number]

function Cutaway({windows,children}:{windows:CutawayWindow[];children:ReactNode}) {
  const shell=useRef<T.Group>(null!)
  const materials=useRef<{material:T.Material;opacity:number;transparent:boolean;depthWrite:boolean}[]>([])
  const previous=useRef(-1)

  useLayoutEffect(()=>{
    const originals:{mesh:T.Mesh;material:T.Material}[]=[]
    shell.current.traverse(node=>{
      if(!(node instanceof T.Mesh)||!node.visible||Array.isArray(node.material))return
      const original=node.material
      const material=original.clone()
      originals.push({mesh:node,material:original})
      materials.current.push({material,opacity:original.opacity,transparent:original.transparent,depthWrite:original.depthWrite})
      node.material=material
    })
    return ()=>{
      originals.forEach(({mesh,material})=>{mesh.material=material})
      materials.current.forEach(({material})=>material.dispose())
      materials.current=[]
      previous.current=-1
    }
  },[])

  useFrame(()=>{
    const time=useStory.getState().time
    let openness=0
    for(const [start,open,close,end] of windows){
      const enter=T.MathUtils.smootherstep(time,start,open)
      const exit=1-T.MathUtils.smootherstep(time,close,end)
      openness=Math.max(openness,enter*exit)
    }
    const opacity=1-openness
    if(opacity===previous.current)return
    previous.current=opacity
    shell.current.visible=opacity>.005
    for(const entry of materials.current){
      const blend=opacity<.998
      const transparent=entry.transparent||blend
      if(entry.material.transparent!==transparent){
        entry.material.transparent=transparent
        entry.material.needsUpdate=true
      }
      entry.material.depthWrite=entry.depthWrite&&!blend
      entry.material.opacity=entry.opacity*opacity
    }
  })

  return <group ref={shell}>{children}</group>
}

const clinicRoofWindows:CutawayWindow[]=[[4.76,5.12,6.01,6.39]]
const clinicFacadeWindows:CutawayWindow[]=[[.64,1.08,1.79,2.18],[3.75,4.21,5.82,6.30]]
const homeFacadeWindows:CutawayWindow[]=[[1.66,2.10,2.83,3.17]]

function HomeFacade(){
  return <Cutaway windows={homeFacadeWindows}>
    <ClayBatch>
      <Box p={[2.05,1.35,-.035]} s={[.16,2.65,3.55]} c="#dbb59f"/>
      <Box p={[0,.44,1.71]} s={[4.19,.50,.16]} c="#e3bda8"/>
      <Box p={[0,2.40,1.71]} s={[4.19,.55,.16]} c="#e3bda8"/>
      <Box p={[-1.85,1.43,1.71]} s={[.49,1.52,.16]} c="#e3bda8"/>
      <Box p={[.17,1.43,1.71]} s={[.44,1.52,.16]} c="#e3bda8"/>
      <Box p={[1.84,1.43,1.71]} s={[.48,1.52,.16]} c="#e3bda8"/>
      <Box p={[-.77,1.45,1.81]} s={[1.65,1.46,.075]} c="#f7ead7"/>
      <Box p={[-.77,1.45,1.854]} s={[1.50,1.30,.025]} c="#a6c9d4"/>
      <Box p={[-.77,1.45,1.876]} s={[.052,1.31,.029]} c="#f8ecda"/>
      <Box p={[-.77,1.48,1.875]} s={[1.52,.049,.028]} c="#f8ecda"/>
      <Box p={[-.77,.71,1.89]} s={[1.77,.10,.20]} c="#f4e0cc"/>
      <Box p={[1.02,1.27,1.80]} s={[1.15,1.83,.11]} c="#f2e4d4" r={.045}/>
      <Box p={[1.02,1.26,1.867]} s={[1.01,1.68,.063]} c="#9e7364" r={.045}/>
      <Box p={[1.02,1.54,1.91]} s={[.67,.62,.036]} c="#bed1d4" r={.034}/>
      <Box p={[1.37,1.08,1.925]} s={[.108,.032,.042]} c="#e8c791" r={.014}/>
      <Box p={[1.02,.19,1.93]} s={[1.29,.16,.48]} c="#d3b29d"/>
    </ClayBatch>
  </Cutaway>
}

function ClinicRoof() {
  return <Cutaway windows={clinicRoofWindows}><ClayBatch>
    <Box p={[0,3.58,-.85]} s={[12.52,.37,8.91]} c="#e4ede9" r={.12}/>
    <Box p={[0,3.40,-.86]} s={[12.04,.08,8.47]} c="#fcf6e8" r={.04}/>
    <Box p={[0,3.80,-.85]} s={[12.05,.105,8.42]} c="#a6c5c4" r={.035}/>
    {[-1,1].map(side=><group key={side}>
      <Box p={[side*6.07,3.89,-.85]} s={[.19,.24,8.65]} c="#d7e4e1"/>
      <Box p={[0,3.89,-.85+side*4.24]} s={[12.29,.24,.18]} c="#d7e4e1"/>
      <Box p={[side*6.04,3.34,-.85]} s={[.16,.13,8.23]} c="#b0ccca"/>
    </group>)}
    {[-3.35,3.55].map(x=><group key={x} position={[x,3.86,-2.2]}>
      <Box p={[0,.24,0]} s={[1.46,.48,.94]} c="#bacdcb" r={.11}/>
      <Box p={[0,.506,0]} s={[1.53,.09,1.01]} c="#d9e6e4" r={.04}/>
      {[-.25,-.1,.05,.20].map(y=><Box key={y} p={[0,y+.24,.481]} s={[1.19,.028,.023]} c="#6d929a" r={.009}/>)}
    </group>)}
    {[[-3.45,-1.1],[-.26,.36],[2.75,.36],[4.9,-3.2]].map(([x,z])=>
      <group key={x} position={[x,3.32,z]}>
        <Box s={[1.29,.073,.58]} c="#a5b9b9" r={.06}/>
        <Box p={[0,-.048,0]} s={[1.18,.035,.49]} c="#fff4cf" r={.037}/>
      </group>)}
  </ClayBatch></Cutaway>
}
function Clinic({ night }: { night: boolean }) {
  return <>
    <ClinicRoof/>
    <ClayBatch><Box p={[0,.1,-.85]} s={[12.6,.2,9.1]} c="#e3eced" r={.23}/>
    <Box p={[0,.22,-.85]} s={[12.05,.16,8.5]} c="#f5f3e8"/>
    <Box p={[0,1.75,-5]} s={[12,3.2,.18]} c="#ecf4ed"/>
    <Box p={[0,.60,-4.89]} s={[11.8,.53,.055]} c="#b8d8d1"/>
    {[-4.1,-1.22,1.66,4.55].map(x=><group key={x} position={[x,1.94,-4.88]}>
      <Box s={[1.7,1.09,.075]} c="#fbfaf1"/>
      <Box p={[0,0,.048]} s={[1.56,.93,.025]} c="#a4ccda"/>
      <Box p={[0,0,.068]} s={[.05,.94,.031]} c="#eff5ec"/>
      <Box p={[0,0,.068]} s={[1.58,.043,.031]} c="#eff5ec"/>
    </group>)}
    <Box p={[-5.95,1.74,-.75]} s={[.16,3.15,8.48]} c="#eef5f0"/>
    <Box p={[5.95,1.74,-2.27]} s={[.16,3.15,5.55]} c="#dce9eb"/>
    <Box p={[0,3.28,-4.9]} s={[12.4,.28,.51]} c="#c5e2e3"/>
    </ClayBatch>
    <Cutaway key={night ? 'lit' : 'unlit'} windows={clinicFacadeWindows}>
      <ClayBatch>
        <Box p={[0,3.24,3.25]} s={[11.98,.27,.45]} c="#f4fcfa"/>
        <Box p={[.35,3.28,3.55]} s={[3.15,.51,.18]} c={theme.teal}/>
        {[-5.85,-1.29,1.97,5.85].map(x=><Box key={x} p={[x,1.72,3.27]} s={[.24,3.02,.23]} c="#d9e6e1"/>)}
        <Box p={[5.95,.68,1.90]} s={[.16,.80,2.78]} c="#dce9e3"/>
        <Box p={[5.95,2.98,1.90]} s={[.16,.62,2.78]} c="#dce9e3"/>
        {[.56,1.9,3.25].map(z=><Box key={z} p={[5.95,1.88,z]} s={[.12,1.64,.086]} c="#b5d2d0"/>)}
        <Box p={[.35,.24,4.02]} s={[2.55,.09,1.20]} c="#a3c9c6"/>
        {[-3.64,3.94].map((x,i)=><group key={x} position={[x,1.84,3.32]}>
          <Box p={[0,-1.14,0]} s={[i===0?4.40:3.76,.79,.22]} c="#e2ede7"/>
          <Box p={[0,-.74,.064]} s={[i===0?4.40:3.76,.105,.22]} c="#a8c9c5"/>
          <Box p={[0,1.02,0]} s={[i===0?4.40:3.76,.40,.23]} c="#e2ede7"/>
          {[-1,0,1].map(m=><Box key={m} p={[m*(i===0?2.17:1.86),.08,.05]} s={[.076,1.6,.106]} c="#b5d2d0"/>)}
        </group>)}
        {[-1,1].map(side=><group key={side} position={[.35+side*.771,1.65,3.38]}>
          <Box p={[0,-.15,0]} s={[.058,2.28,.126]} c="#9ebcbd"/>
          <Box p={[side*.20,-.14,.085]} s={[.036,.33,.074]} c="#7e9c9e" r={.016}/>
        </group>)}
      </ClayBatch>
      <Label p={[.35,3.28,3.65]} text="qtrack clinic" w={2.96} h={.41} bg={theme.teal} fg="#ffffff" size={70}/>
      {[-3.64,3.94].map((x,i)=><mesh key={x} position={[x,1.94,3.33]}>
        <boxGeometry args={[i===0?4.35:3.72,1.58,.022]}/>
        <meshStandardMaterial transparent opacity={.24} color="#9bc9d5" depthWrite={false}/>
      </mesh>)}
      <mesh position={[5.95,1.88,1.90]}><boxGeometry args={[.024,1.64,2.74]}/><meshStandardMaterial transparent opacity={.24} color="#9bc9d5" depthWrite={false}/></mesh>
      <mesh position={[.35,1.61,3.38]}><boxGeometry args={[2.96,2.48,.024]}/><meshStandardMaterial transparent opacity={.15} color="#aeccd8" depthWrite={false}/></mesh>
      {night && <ClinicGlow/>}
    </Cutaway>
    <ClayBatch>
    {roomX.map((x,i)=><group key={x} position={[x,0,-3.4]}>
      <Box p={[0,.32,0]} s={[2.34,.085,2.95]} c={i%2?'#d4e9ed':'#d5e8dc'}/>
      <Blob p={[.16,.369,.13]} s={[.72,1,.42]}/>
      <Box p={[-1.21,1.12,0]} s={[.07,1.65,2.89]} c="#cee8e7"/>
      <Box p={[0,2.69,1.43]} s={[2.46,.10,.1]} c="#acd4d8"/>
      <mesh position={[.85,1.53,1.42]}><boxGeometry args={[.62,2.21,.035]}/><meshStandardMaterial color={theme.glass} transparent opacity={.26} depthWrite={false}/></mesh>
      <Label p={[0,2.85,1.5]} text={`Room ${i+1}`} w={1.11} h={.27}/>
      <Box p={[.15,.77,.04]} s={[1.34,.85,.6]} c="#b8c9bc"/>
      <Box p={[.15,1.22,.04]} s={[1.45,.1,.7]} c="#f8f4df"/>
    </group>)}
    {[-4.63,-3.14].map(x=><Sofa key={x} p={[x,.29,-.58]} yaw={0} c="#9bbdb7"/>)}
    </ClayBatch>
  </>
}
function Sofa({p,yaw=0,c}:{p:P;yaw?:number;c:string}) {
  return <group position={p} rotation-y={yaw}>
    <Blob p={[0,.017,.061]} s={[.78,1,.42]}/>
    <ClayBatch><Box p={[0,.24,0]} s={[1.44,.38,.76]} c={c} r={.12}/>
    <Box p={[0,.52,-.32]} s={[1.46,.63,.18]} c={c} r={.09}/>
    {[-1,1].map(x=><group key={x}>
      <Box p={[x*.68,.42,.015]} s={[.15,.38,.79]} c={c}/>
      <Box p={[x*.322,.42,.031]} s={[.59,.16,.57]} c={c} r={.077}/>
      <Box p={[x*.39,.62,-.211]} s={[.56,.36,.13]} c={c} r={.077}/>
      <Box p={[x*.55,.061,.215]} s={[.11,.11,.11]} c="#665c51" r={.03}/>
    </group>)}
    </ClayBatch>
  </group>
}
function Clock({reduce}:{reduce:boolean}) {
  const hand=useRef<T.Group>(null!)
  useFrame(({clock})=>{if(hand.current)hand.current.rotation.z=reduce?-.6:-clock.elapsedTime*2.9})
  return <group position={[-3.55,2.45,-2.09]}>
    <mesh><circleGeometry args={[.37,24]}/><meshStandardMaterial color="#faf8eb"/></mesh>
    {Array.from({length:12},(_,i)=><Ball key={i} p={[Math.sin(i*circle/12)*.286,Math.cos(i*circle/12)*.286,.02]} s={[.02,.02,.025]} c={theme.ink}/>)}
    <group ref={hand}><Box p={[0,.12,.04]} s={[.045,.27,.024]} c={theme.ink}/></group>
    <Box p={[.08,.04,.04]} s={[.19,.04,.022]} c={theme.teal}/>
  </group>
}
function Desk({reduce,old=false}:{reduce:boolean;old?:boolean}) {
  const print=useRef<T.Group>(null!)
  useFrame(()=>{if(print.current)print.current.position.z=.24+limit((useStory.getState().actionTime-4.19)*3.2)*.69})
  return <group position={[2.12,.31,.37]}>
    <Blob p={[.03,.006,.11]} s={[1.44,1,.57]}/>
    <Box p={[0,.48,0]} s={[2.65,.87,.95]} c={old?'#d9c5a8':'#c3dedc'} r={.14}/>
    <Box p={[0,.97,0]} s={[2.8,.11,1.08]} c="#f5f6e8"/>
    <Person role="receptionist" p={[.4,.14,-.72]} c={old?'#a58bb4':theme.blue} motion={old?'wave':'hand'} seated reduce={reduce} variant={1}/>
    {old?<>
      {Array.from({length:7},(_,i)=><Box key={i} p={[-.45+i*.155,1.03+(i%4)*.06,.12]} s={[.76,.06,.48]} c={i%2?'#f5edd9':'#d5b481'} yaw={Math.sin(i)*.32}/>)}
      <Label p={[.7,2.37,.02]} text="?" w={.47} h={.46} size={340}/>
    </>:<>
      <Box p={[-.59,1.35,0]} s={[1.38,.63,.09]} c={theme.ink}/>
      <Label p={[-.59,1.35,.052]} text={'Room 1     Room 2     Room 3\n● ● ●        ● ●          ●'} w={1.27} h={.53} bg="#d7f0ec" size={40}/>
      <Label p={[-.68,1.97,.05]} text="▣  Admin controls access" w={1.67} h={.32} size={40}/>
      <Box p={[.86,1.18,.08]} s={[.52,.3,.51]} c="#829eaa"/>
      <group ref={print} position={[0,0,.24]}><Box p={[.86,1.09,0]} s={[.34,.03,.34]} c={theme.mint}/></group>
      <Person p={[1.04,-.19,1.06]} c={theme.clothes[2]} skin={theme.skin[1]} motion="hand" yaw={-1.2} reduce={reduce}/>
    </>}
  </group>
}
function Home({reduce}:{reduce:boolean}) {
  return <group position={[-10,.04,2.1]}>
    <Box p={[0,.13,0]} s={[4.17,.25,3.68]} c="#f9dfc1"/>
    <Box p={[0,1.34,-1.7]} s={[4.18,2.67,.16]} c="#e8c9bb"/>
    <Box p={[-2.02,1.34,-.46]} s={[.16,2.67,2.67]} c="#e5c6b7"/>
    <ClayBatch>
      <Box p={[0,2.81,-.08]} s={[4.36,.26,3.55]} c="#e5c0a9" r={.10}/>
      <Box p={[0,2.66,-.08]} s={[4.16,.072,3.44]} c="#fff1dc"/>
      <Gable p={[0,2.91,-.08]} w={4.25} d={3.44} wall="#d3a38d" roof="#ab7565"/>
      <Box p={[0,2.54,.38]} s={[.84,.12,.40]} c="#f8e6b7" r={.065}/>
      <Box p={[.87,1.48,-1.599]} s={[1.22,.92,.035]} c={theme.glass}/>
      <Box p={[.87,1.48,-1.57]} s={[.041,.92,.031]} c="#fff1d9"/>
      <Box p={[.87,1.48,-1.57]} s={[1.22,.041,.031]} c="#fff1d9"/>
      <Box p={[.87,.99,-1.54]} s={[1.42,.096,.22]} c="#f9ead6"/>
      <Box p={[1.68,.69,-.55]} s={[.39,.084,.47]} c="#bc8d68" r={.05}/>
      <Box p={[1.68,.45,-.55]} s={[.31,.49,.39]} c="#ad7d5c" r={.043}/>
      <Box p={[1.69,.762,-.55]} s={[.21,.061,.24]} c="#78a49f" r={.02}/>
    </ClayBatch>
    <HomeFacade/>
    <Blob p={[1.68,.268,-.49]} s={[.29,1,.33]}/>
    <Sofa p={[-.37,.27,-.55]} c="#cd9d78"/>
    <Box p={[.23,.267,.77]} s={[2.5,.04,1.35]} c="#eed3af"/>
    <Person p={[-.39,.59,-.45]} c={theme.clothes[0]} motion="phone" seated variant={1} reduce={reduce}/>

    <Gate from={2} to={2.91}><PhoneDemo reduce={reduce}/></Gate>
  </group>
}
function PhoneDemo({reduce}:{reduce:boolean}){
  const screen=useRef<T.Group>(null!), ticket=useRef<T.Group>(null!)
  const phoneRef=useRef<T.Group>(null!)
  useFrame(({clock})=>{
    if (!screen.current || !ticket.current || !phoneRef.current) return
    const f=useStory.getState().actionTime-2
    screen.current.position.y=1.26+T.MathUtils.smoothstep(f,0,.2)*.49+(reduce?0:Math.sin(clock.elapsedTime*2.1)*.04)
    screen.current.rotation.y=-.11+Math.sin(f*Math.PI)*.17
    ticket.current.position.set(.46+limit((f-.49)*5)*.36,.01+limit((f-.48)*5)*.24,.13+limit((f-.49)*5)*.19)
    ticket.current.scale.setScalar(Math.max(.001,T.MathUtils.smoothstep(f,.46,.66)))
    phoneRef.current.position.x=.36
  })
  return <group ref={screen} position={[0,1.38,1.28]}>
    <group ref={phoneRef} scale={2.25}><Phone/></group>
    {['+91','+91 98765','+91 98765 43210'].map((number,i)=><Gate action key={i} from={2+i*.09} to={2+(i+1)*.09}><Label p={[.36,.08,.151]} text={'Phone number\n'+number} w={.78} h={.51} size={58}/></Gate>)}
    {Array.from({length:6},(_,i)=><Gate action key={i} from={2.27+i*.038} to={i===5?2.5:2.27+(i+1)*.038}><Label p={[.36,.08,.151]} text={'One-time code\n'+[...'482701'].map((n,j)=>j<=i?n:'·').join('  ')} w={.78} h={.51} size={58}/></Gate>)}
    <Gate action from={2.5} to={2.91}><Label p={[.36,.08,.151]} text={'✓  Confirmed\nClinic selected'} w={.78} h={.51} size={58}/></Gate>
    <group ref={ticket}><Box s={[.86,.49,.075]} c={theme.teal}/><Label p={[0,0,.042]} text="A-14" w={.8} h={.43} bg={theme.teal} fg="#ffffff" size={157}/></group>
  </group>
}
function Queue({reduce}:{reduce:boolean}) {
  const path=useRef<T.Mesh>(null!)
  const branches=useRef<T.Mesh[]>([])
  const branchMeshes=useMemo(()=>branchPoints.map(points=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),32,.035,5,false)),[])
  useEffect(()=>()=>branchMeshes.forEach(geometry=>geometry.dispose()),[branchMeshes])
  const nodes=useRef<T.Group[]>([])
  const first=useRef<T.Group>(null!)
  const geometry=useMemo(()=>new T.TubeGeometry(route,52,.069,7,false),[])
  useFrame(({clock})=>{
    if (!path.current || !first.current) return
    const t=useStory.getState().time, f=t-3
    const draw=limit(f*2.6+.07)
    geometry.setDrawRange(0,Math.floor(draw*52)*7*6)
    path.current.visible=t<7
    branches.current.forEach((branch,i)=>{
      branch.visible=t>=3&&t<4.12
      const grow=limit(f*2.4-i*.1)
      branch.geometry.setDrawRange(0,Math.floor(grow*32)*5*6)
    })
    nodes.current.forEach((node,i)=>{
      const u=limit((i+1)/7+.065*(reduce?0:Math.sin(clock.elapsedTime*.75+i*.32)))
      node.visible=draw>=u&&t<5.95
      route.getPointAt(u,node.position);node.position.y+=.21
    })
    first.current.rotation.y=-.32
  })
  return <>
    {branchMeshes.map((geometry,i)=><mesh key={i} ref={node=>{if(node)branches.current[i]=node}} geometry={geometry}><meshStandardMaterial color={theme.mint} emissive={theme.teal} emissiveIntensity={.48}/></mesh>)}
    <mesh ref={path} geometry={geometry}><meshStandardMaterial color={theme.mint} emissive={theme.teal} emissiveIntensity={.66}/></mesh>
    {Array.from({length:6},(_,i)=><group key={i} ref={node=>{if(node)nodes.current[i]=node}}><Ball p={[0,0,0]} s={[.145,.145,.145]} c={theme.teal}/><Label p={[0,.32,.06]} text={String(6-i)} w={.37} h={.31} bg={theme.teal} fg="#ffffff" size={240}/></group>)}
    {locations.map((p,i)=><group key={i} position={p}>
      <Gate from={2.97} to={4.02}><Person p={[0,0,0]} motion="phone" c={theme.clothes[i%6]} skin={theme.skin[i%4]} variant={i%4} scale={i===1?.7:.92} reduce={reduce}/></Gate>
      <Label p={[0,1.89,.1]} text={`A-${14+i}`} w={.69} h={.29} bg={theme.teal} fg="#ffffff" size={107}/>
    </group>)}
    <group ref={first} position={[-7.05,2.19,5.6]}>
      <Gate from={3} to={3.29}><Label p={[0,0,0]} text="3 ahead · about 12 min" w={2.67} h={.48} size={47}/></Gate>
      <Gate from={3.29} to={3.58}><Label p={[0,0,0]} text="2 ahead · about 8 min" w={2.67} h={.48} size={47}/></Gate>
      <Gate from={3.58} to={4}><Label p={[0,0,0]} text="1 ahead · about 4 min" w={2.67} h={.48} size={47}/></Gate>
    </group>
  </>
}
function Consultation({reduce}:{reduce:boolean}) {
  const paper=useRef<T.Group>(null!), badge=useRef<T.Group>(null!)
  useFrame(()=>{
    if (!paper.current || !badge.current) return
    const f=useStory.getState().actionTime-5
    const s=limit((f-.68)*6)
    paper.current.visible=f>.68
    paper.current.position.set(5.05-.72*s,1.25+Math.sin(s*Math.PI)*.47, -3.1+1.23*s)
    paper.current.rotation.x=-1.1+s*.9
    const b=T.MathUtils.smoothstep(f,.08,.28)
    badge.current.position.set(4.75+.69*b,2.18-.74*b,-3.58)
    badge.current.scale.setScalar((.95-.51*b)*T.MathUtils.smoothstep(f,.025,.12))
  })
  return <>
    <Gate action from={5} to={5.25}>
      <Person p={[4.92,.3,-2.51]} c={theme.blue} skin={theme.skin[1]} motion="stamp" yaw={Math.PI} reduce={reduce}/>
      <Label p={[5.05,1.28,-2.98]} text="Doctor ID" w={.54} h={.28} size={83}/>
    </Gate>
    <group ref={badge}><Label p={[0,0,0]} text="✓ Verified" w={1.13} h={.34} bg={theme.teal} fg="#fff" size={83}/></group>
    <Gate action from={5.22} to={5.53}>
      <Label p={[5.42,1.51,-3.02]} text="Call next" w={.83} h={.3} bg={theme.blue} fg="#fff" size={81}/>
    </Gate>
    <Gate action from={5.36} to={5.62}><Person path={walk} p={walk[0]} c={theme.clothes[0]} motion="walk" variant={1} scale={.91} reduce={reduce}/></Gate>
    <Gate action from={5.62} to={6.1}>
      <group position={[4.32,.29,-1.89]} rotation-y={Math.PI} scale={[.56,.88,.88]}>
        <Sofa p={[0,0,0]} c="#badbd2"/>
      </group>
      <Person p={[4.32,.60,-1.91]} c={theme.clothes[0]} motion="sit" yaw={2.72} variant={1} reduce={reduce}/>
    </Gate>
    <group ref={paper}><Label p={[0,0,0]} text={'Prescription\n━━━━━━━━\n━━━━━━'} w={.6} h={.57} size={55}/></group>
  </>
}
const privacy=['Privacy','One-time code','Hidden records','Audit trail']
function PrivacyIcon({kind}:{kind:number}){
  const outline=useMemo(()=>{
    const shape=new T.Shape()
    shape.moveTo(-.28,.21);shape.lineTo(0,.32);shape.lineTo(.28,.21)
    shape.quadraticCurveTo(.25,-.18,0,-.3);shape.quadraticCurveTo(-.25,-.18,-.28,.21)
    return new T.ExtrudeGeometry(shape,{depth:.07,bevelEnabled:true,bevelThickness:.025,bevelSize:.02,bevelSegments:1})
  },[])
  useEffect(()=>()=>outline.dispose(),[outline])
  return <group position={[0,.08,.24]}>
    {kind===0&&<><mesh geometry={outline}><meshStandardMaterial color={theme.teal}/></mesh><Label p={[0,.03,.105]} text="✓" w={.32} h={.35} bg={theme.teal} fg="#fff" size={340}/></>}
    {kind===1&&<><mesh position={[-.15,.1,0]}><torusGeometry args={[.145,.052,8,18]}/><meshStandardMaterial color={theme.teal}/></mesh><group rotation-z={-.37}><Box p={[.095,.032,0]} s={[.46,.09,.105]} c={theme.teal}/><Box p={[.28,-.027,0]} s={[.08,.19,.1]} c={theme.teal}/></group></>}
    {kind===2&&<><Ball p={[0,0,0]} s={[.32,.17,.07]} c={theme.teal}/><Ball p={[0,0,.046]} s={[.108,.107,.054]} c="#f7fffd"/><group rotation-z={-.75}><Box p={[0,0,.115]} s={[.65,.085,.073]} c={theme.blue}/></group></>}
    {kind===3&&<><Box s={[.48,.54,.11]} c={theme.teal}/>{[-.13,0,.13].map(y=><Box key={y} p={[0,y,.065]} s={[.28,.039,.028]} c="#f7fffd"/>)}</>}
  </group>
}
function Privacy({reduce}:{reduce:boolean}) {
  const icons=useRef<T.Group[]>([])
  useFrame(({clock,camera,size})=>{
    const portrait=size.width/size.height<.85
    icons.current.forEach((icon,i)=>{
      const a=i*circle/4+(reduce?0:clock.elapsedTime*.24)+useStory.getState().time*.45
      icon.position.set(Math.cos(a)*(portrait?3.2:4.65),5.68+Math.sin(a*2)*.28,Math.sin(a)*(portrait?2.76:3.28))
      icon.rotation.y=Math.atan2(camera.position.x-icon.position.x,camera.position.z-icon.position.z)
    })
  })
  return <>{privacy.map((label,i)=><group key={label} ref={g=>{if(g)icons.current[i]=g}}>
    <Ball p={[0,.06,0]} s={[.56,.58,.2]} c="#b5e4dc"/>
    <PrivacyIcon kind={i}/>
    <Label p={[0,-.49,.15]} text={label} w={1.45} h={.3} size={68}/>
  </group>)}</>
}
function Mood({daylight}:{daylight:Lighting}) {
  const {scene}=useThree()
  const key=useRef<T.DirectionalLight>(null!)
  const fog=useMemo(()=>new T.Fog(daylight.horizon,33,92),[daylight.horizon])
  const sunColor=useMemo(()=>new T.Color(daylight.sunColor),[daylight.sunColor])
  const sheltered=useMemo(()=>new T.Color('#dce7f0'),[])
  useEffect(()=>{scene.fog=fog;return()=>{scene.fog=null}},[scene,fog])
  useFrame(()=>{
    if (!key.current) return
    const t=useStory.getState().time
    const muted=t>=.65&&t<2.3?Math.sin(Math.PI*(t-.65)/1.65):0
    key.current.intensity=daylight.sunIntensity*(1-muted*.28)
    key.current.color.copy(sunColor).lerp(sheltered,muted*.32)
    fog.near=33-muted*10
  })
  return <>
    <ambientLight intensity={daylight.ambientIntensity}/>
    <hemisphereLight args={[daylight.skyColor,daylight.bounce,daylight.skyIntensity]}/>
    <directionalLight ref={key} position={daylight.sun} color={daylight.sunColor} intensity={daylight.sunIntensity}/>
    <directionalLight position={[9,6,-5]} color={daylight.fill} intensity={daylight.fillIntensity}/>
  </>
}
export default function World({dayPart,reduce,ready,fail}:{dayPart:DayPart;reduce:boolean;ready:()=>void;fail:()=>void}) {
  const daylight=lighting[dayPart]
  const mobile=window.innerWidth<=760
  return <Canvas camera={{fov:43,near:.09,far:95,position:chapters[0].eye}} dpr={[1,mobile?1.25:1.75]} gl={{alpha:true,antialias:true,powerPreference:'high-performance',toneMapping:T.ACESFilmicToneMapping}} fallback={<span/>}>
    <ScenePlayback reduce={reduce}/>
    <Rig reduce={reduce} ready={ready} fail={fail}/>
    <Mood daylight={daylight}/><Clouds dayPart={dayPart} reduce={reduce}/>{(dayPart==='night'||dayPart==='afternoon')&&<SkyLight body={dayPart==='night'?'moon':'sun'}/>}<ClayBatch key={dayPart}><City daylight={daylight}/></ClayBatch><StreetShadows casters={casters} daylight={daylight}/><NightLamps positions={lampPositions} active={dayPart==='evening'||dayPart==='night'}/><TreeCanopies reduce={reduce}/><StreetDetails reduce={reduce}/><StreetTraffic reduce={reduce} daylight={daylight}/>{dayPart==='night'&&<CarHeadlights reduce={reduce}/>}<CrossingSignals reduce={reduce}/><Ducks reduce={reduce}/><Neighbors reduce={reduce}/><Clinic night={dayPart==='night'}/><Home reduce={reduce}/>
    <Gate from={0} to={1.03}><Q p={[.16,5.08,.6]} reduce={reduce} dark={dayPart==='night'}/></Gate>
    <Gate from={.46} to={3.19}><WaitingCrowd reduce={reduce}/></Gate>
    <Gate from={.46} to={1.91}><Clock reduce={reduce}/><Desk old reduce={reduce}/></Gate>
    <Gate from={2.96} to={7.14}><Queue reduce={reduce}/></Gate>
    <Gate from={3.94} to={8.2}><Desk reduce={reduce}/></Gate>
    <Gate from={.57} to={2.07}><Person p={[.04,.3,-1.73]} role="doctor" motion="idle" scale={.88} reduce={reduce}/></Gate>
    <Gate from={3.91} to={8.2}>{roomX.map((x,i)=><group key={x}>
      <Person p={[x+.18,.32,-3.94]} role="doctor" c={theme.blue} skin={theme.skin[i]} motion={i===2?'hand':'idle'} variant={i} scale={.92} reduce={reduce}/>
      <Gate from={4} to={5}>{Array.from({length:3-i},(_,j)=><Ball key={j} p={[x-.27+j*.24,1.31,-3.17]} s={[.07,.07,.07]} c={theme.teal}/>)}</Gate>
    </group>)}</Gate>
    <Gate from={4.91} to={6.06}><Consultation reduce={reduce}/></Gate>
    <Gate from={5.88} to={7.02}><Privacy reduce={reduce}/></Gate>
    <Gate from={6.89} to={8.1}><FinalPath dark={dayPart==='night'}/><Q p={finaleMark.position} reduce={reduce} dark={dayPart==='night'} finale/></Gate>
  </Canvas>
}
function FinalPath({dark}:{dark:boolean}) {
  const colors=markColors[dark?'dark':'light']
  const ref=useRef<T.InstancedMesh>(null!)
  const object=useMemo(()=>new T.Object3D(),[])
  const point=useMemo(()=>new T.Vector3(),[])
  const destination=useMemo(()=>new T.Vector3(),[])
  const markColor=useMemo(()=>new T.Color(),[])
  const mint=useMemo(()=>new T.Color(theme.mint),[])
  const ring=useMemo(()=>new T.Color(colors.ring),[colors.ring])
  const plus=useMemo(()=>new T.Color(colors.plus),[colors.plus])
  useFrame(()=>{
    if (!ref.current) return
    const f=limit((useStory.getState().time-6.89)*1.68)
    for(let i=0;i<44;i++){
      const u=i/43, angle=u*finaleMark.arc+finaleMark.start
      route.getPointAt(u,point)
      const x=i===43?finaleMark.plus[0]:Math.cos(angle)
      const y=i===43?finaleMark.plus[1]:Math.sin(angle)
      destination.set(finaleMark.position[0]+x*1.08*Math.cos(finaleMark.yaw),finaleMark.position[1]+y*1.08,finaleMark.position[2]-x*1.08*Math.sin(finaleMark.yaw))
      ref.current.setColorAt(i,markColor.copy(mint).lerp(i===43?plus:ring,T.MathUtils.smoothstep(f,.46,.92)))
      object.position.copy(point).lerp(destination,T.MathUtils.smootherstep(f,0,1))
      object.scale.setScalar((.08+.027*(i%5===0?1:0))*(1-T.MathUtils.smoothstep(f,.85,1)));object.updateMatrix();ref.current.setMatrixAt(i,object.matrix)
    }
    ref.current.instanceMatrix.needsUpdate=true
    if(ref.current.instanceColor)ref.current.instanceColor.needsUpdate=true
  })
  return <instancedMesh ref={ref} args={[ball,undefined,44]} frustumCulled={false}><meshBasicMaterial toneMapped={false}/></instancedMesh>
}

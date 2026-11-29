import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode, type SuspenseProps, Suspense } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useRef } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useStory } from '../store'
import { theme } from '../story/theme'
export type P = [number, number, number]
const rounded = new Map<string,T.BufferGeometry>()
const materials = new Map<string,T.MeshStandardMaterial>()
export const ball = new T.SphereGeometry(1, 12, 8)
const smoothBall = new T.SphereGeometry(1, 24, 16)
const tube = new T.CylinderGeometry(1, 1, 1, 12)
const capsule = new T.CapsuleGeometry(.5, 1, 7, 14)
export const shadowGeometry = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
let shadowMaterial: T.MeshBasicMaterial | undefined
export function getShadowMaterial() {
  if (shadowMaterial) return shadowMaterial
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')!
  const fade = context.createRadialGradient(32, 32, 2, 32, 32, 32)
  fade.addColorStop(0, 'rgba(37,62,63,.30)')
  fade.addColorStop(.42, 'rgba(37,62,63,.18)')
  fade.addColorStop(1, 'rgba(37,62,63,0)')
  context.fillStyle = fade
  context.fillRect(0, 0, 64, 64)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  shadowMaterial = new T.MeshBasicMaterial({ map:texture, transparent:true, depthWrite:false, toneMapped:false })
  return shadowMaterial
}
function mat(color:string) {
  if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({ color, roughness:.82 }))
  return materials.get(color)!
}
export function Box({p=[0,0,0],s,c,r=.09, yaw=0}:{p?:P;s:P;c:string;r?:number;yaw?:number}) {
  const key = [s,r].join(',')
  if (!rounded.has(key)) rounded.set(key,new RoundedBoxGeometry(...s,r>=.11&&Math.max(...s)<1?3:1,Math.min(r,...s.map(n=>n/2))))
  return <mesh position={p} rotation-y={yaw} geometry={rounded.get(key)} material={mat(c)} />
}
export function Ball({p,s,c,kind='ball'}:{p:P;s:P;c:string;kind?:'ball'|'tube'|'capsule'}) {
  return <mesh position={p} scale={s} geometry={kind==='tube'?tube:kind==='capsule'?capsule:smoothBall} material={mat(c)}/>
}
export function ClayBatch({children}:{children:ReactNode}) {
  const source=useRef<T.Group>(null!), output=useRef<T.Group>(null!)
  useLayoutEffect(()=>{
    const input=source.current, destination=output.current
    input.updateWorldMatrix(true,true)
    const inverse=input.matrixWorld.clone().invert()
    const geometries:T.BufferGeometry[]=[]
    const originals:T.Mesh[]=[]
    input.traverse(node=>{
      if(!(node instanceof T.Mesh) || !node.visible || node.geometry.hasAttribute('color') || !(node.material instanceof T.MeshStandardMaterial) || node.material.transparent || node.material.map) return
      const g=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone()
      g.applyMatrix4(inverse.clone().multiply(node.matrixWorld))
      const tint=node.material.color
      const colors=new Float32Array(g.getAttribute('position').count*3)
      for(let i=0;i<colors.length;i+=3){colors[i]=tint.r;colors[i+1]=tint.g;colors[i+2]=tint.b}
      g.setAttribute('color',new T.BufferAttribute(colors,3))
      geometries.push(g)
      node.visible=false;originals.push(node)
    })
    if (!geometries.length) return
    const geometry=mergeGeometries(geometries)
    geometries.forEach(g=>g.dispose())
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
    const mesh=new T.Mesh(geometry,material)
    destination.add(mesh)
    return ()=>{
      originals.forEach(original=>{original.visible=true})
      destination.remove(mesh);geometry.dispose();material.dispose()
    }
  },[])
  return <><group ref={source}>{children}</group><group ref={output}/></>
}
export function Blob({p,s}:{p:P;s:P}) {
  return <mesh position={p} scale={[s[0]*1.25,1,s[2]*1.25]} geometry={shadowGeometry} material={getShadowMaterial()}/>
}
export function Label({p,text,w=.85,h=.32,bg='#f8fffd',fg='#105456',size=72}:{p:P;text:string;w?:number;h?:number;bg?:string;fg?:string;size?:number}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    const planeHeight = Math.round(512*h/w)
    canvas.width = 768; canvas.height = Math.round(planeHeight*1.5)
    const ctx = canvas.getContext('2d')!
    ctx.scale(1.5,1.5)
    ctx.fillStyle=bg
    ctx.beginPath();ctx.roundRect(0,0,512,planeHeight,Math.min(28,planeHeight/3));ctx.fill()
    ctx.fillStyle=fg;ctx.font=`700 ${size}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle'
    text.split('\n').forEach((line,i,lines)=>ctx.fillText(line,256,planeHeight/2+(i-(lines.length-1)/2)*size*1.2,470))
    const result=new T.CanvasTexture(canvas);result.colorSpace=T.SRGBColorSpace;result.anisotropy=4;return result
  },[text,w,h,bg,fg,size])
  useEffect(()=>()=>texture.dispose(),[texture])
  return <mesh position={p}><planeGeometry args={[w,h]}/><meshBasicMaterial map={texture} transparent toneMapped={false} side={T.DoubleSide}/></mesh>
}
export function Phone({p=[0,0,0]}:{p?:P}) {
  return <group position={p}><ClayBatch>
    <Box s={[.38,.66,.073]} c="#314451" r={.049}/>
    <Box p={[0,0,.041]} s={[.363,.643,.030]} c="#172c35" r={.047}/>
    <Box p={[0,0,.057]} s={[.322,.571,.014]} c="#57b8aa" r={.034}/>
    <Box p={[0,.254,.067]} s={[.087,.016,.009]} c="#132934" r={.008}/>
    <Box p={[.191,.128,.011]} s={[.022,.096,.027]} c="#80939d" r={.009}/>
    <Box p={[-.098,.225,-.043]} s={[.107,.102,.029]} c="#253d49" r={.021}/>
    {[-1,1].map(side=><Ball key={side} p={[-.10+side*.023,.22+side*.018,-.060]} s={[.017,.017,.007]} c="#809fba"/>)}
  </ClayBatch></group>
}
type Motion = 'idle'|'walk'|'sit'|'wave'|'phone'|'buzz'|'stamp'|'hand'
type PersonProps={p:P;c?:string;skin?:string;scale?:number;motion?:Motion;seated?:boolean;role?:'patient'|'doctor'|'receptionist';yaw?:number;path?:P[];speed?:number;ambient?:boolean;routeOffset?:number;reduce?:boolean;variant?:number}
export function Person({p,c=theme.clothes[0],skin=theme.skin[0],scale=1,motion='idle',seated=false,role='patient',yaw=0,path,speed=1,ambient=false,routeOffset=.22,reduce=false,variant=0}:PersonProps) {
  const root=useRef<T.Group>(null!), body=useRef<T.Group>(null!), head=useRef<T.Group>(null!), arms=useRef<T.Group[]>([]), legs=useRef<T.Group[]>([])
  const model = useModel(role)
  const curve=useMemo(()=>path ? new T.CatmullRomCurve3(path.map(point=>new T.Vector3(...point)),ambient) : null,[path,ambient])
  const direction=useMemo(()=>new T.Vector3(),[])
  const knees=useRef<T.Group[]>([])
  useFrame(({clock})=>{
    if (!root.current || !body.current) return
    for (let parent = root.current.parent; parent; parent = parent.parent) {
      if (!parent.visible) return
    }
    const t=useStory.getState().actionTime
    const elapsed=reduce?0:clock.elapsedTime
    const walkCycle=ambient?elapsed*speed*9:(t-5.36)*131
    const phase=motion==='walk'?walkCycle:elapsed*(motion==='stamp'?3.5:2.25)+p[0]
    const stride=reduce?0:Math.sin(phase)
    const gesture=reduce?0:Math.sin(elapsed*3.2+p[0])
    root.current.position.set(...p)
    root.current.rotation.y=yaw
    if(curve){
      const progress=ambient
        ? T.MathUtils.euclideanModulo((elapsed*speed)/curve.getLength()+routeOffset,1)
        : T.MathUtils.clamp((t-5.36)/.26,0,1)
      curve.getPointAt(progress,root.current.position)
      curve.getTangentAt(progress,direction)
      root.current.rotation.y=Math.atan2(direction.x,direction.z)
    }
    body.current.position.y= seated||motion==='sit'?-.31:motion==='walk'?Math.abs(stride)*.065:motion==='buzz'?Math.max(0,1-Math.abs((t%1)-.28)*16)*.19:reduce?0:stride*.023
    if(model || !head.current)return
    if (!reduce) head.current.rotation.y=Math.sin(clock.elapsedTime*1.25+p[0])*.09
    head.current.rotation.x=motion==='phone'? .23:motion==='sit'?.09+stride*.04:0
    arms.current.forEach((arm,i)=>{
      if (!arm) return
      arm.rotation.x=motion==='walk'?stride*.66*(i?1:-1):motion==='stamp'?-1.25+stride*.62:motion==='hand'?-1.12+gesture*.22:motion==='phone'||motion==='buzz'?-1.38+gesture*.073:motion==='sit'?-.76:0
      arm.rotation.z=motion==='wave'&&i===1?1.95+stride*.42:(i?1:-1)*.15
    })
    legs.current.forEach((leg,i)=>{
      if (!leg) return
      leg.rotation.x=motion==='walk'?stride*.69*(i?-1:1):seated||motion==='sit'?-1.17+stride*.05:0
      leg.rotation.z=seated||motion==='sit'?(i?1:-1)*.07:0
      const knee=knees.current[i]
      if(knee)knee.rotation.x=seated||motion==='sit'?1.19:motion==='walk'?Math.max(0,stride*(i?-1:1))*.30:.04
    })
  })
  const coat=role==='doctor'?'#f8fffe':c
  const clothingShade = useMemo(() => new T.Color(coat).multiplyScalar(.79).getStyle(),[coat])
  const skinShade = useMemo(() => new T.Color(skin).lerp(new T.Color('#bd705f'),.22).getStyle(),[skin])
  return <group ref={root} position={p} scale={scale} rotation-y={yaw}>
    <Blob p={[0,.02,0]} s={[.39,.018,.28]}/>
    <group ref={body}>
      {model ? <Suspense fallback={null}><Model url={model}/></Suspense> : <>
        <ClayBatch><Box p={[0,.92,0]} s={[.59,.61,.37]} c={coat} r={.15}/>
        {role==='patient' && <>
          <Ball p={[0,1.18,-.12]} s={[.25,.15,.15]} c={c}/>
          <Box p={[0,.782,.179]} s={[.335,.145,.041]} c={clothingShade} r={.042}/>
          <Box p={[0,.788,.192]} s={[.294,.119,.029]} c={c} r={.034}/>
          <Box p={[0,.65,.006]} s={[.557,.082,.36]} c={clothingShade} r={.041}/>
          <Ball p={[0,1.179,.026]} s={[.196,.083,.169]} c={clothingShade}/>
          {[-1,1].map(side=><Box key={side} p={[side*.077,1.08,.185]} s={[.019,.17,.019]} c="#f7f1dd" yaw={side*.08}/>)}
        </>}
        {role==='doctor' && <>
          <Box p={[0,1.03,.181]} s={[.19,.35,.039]} c="#8dcac3" r={.02}/>
          {[-1,1].map(side=><Box key={side} p={[side*.133,1.09,.207]} s={[.088,.25,.045]} c="#e5eeed" r={.02}/>)}
        </>}
        {role==='receptionist'&&<Box p={[.117,1.015,.202]} s={[.154,.085,.029]} c="#e5f8f3" r={.017}/>}
        </ClayBatch>
        <group ref={head} position={[0,1.46,0]}>
          <ClayBatch>
          <Ball p={[0,0,0]} s={[.255,.273,.237]} c={skin}/>
          <Ball p={[0,-.242,-.007]} s={[.108,.103,.101]} c={skin}/>
          {[-1,1].map(side=><group key={side}>
            <Ball p={[side*.244,-.011,.005]} s={[.041,.068,.046]} c={skin}/>
            <Ball p={[side*.258,-.014,.037]} s={[.018,.037,.017]} c={skinShade}/>
            {role!=='doctor'&&<Ball p={[side*.151,-.049,.183]} s={[.040,.024,.014]} c={skinShade}/>}
          </group>)}
          {variant!==3&&<Ball p={[0,.16,-.075]} s={[.261,.17,.212]} c={variant===2?'#c2b8ad':variant===1?'#7e4d37':'#343440'}/>}
          {variant!==3&&[-1,0,1].map((strand)=><Ball key={strand} p={[strand*.092,.173+(strand===0?.036:0),.093]} s={[.116,.113,.118]} c={variant===2?'#c2b8ad':variant===1?'#7e4d37':'#343440'}/>)}
          {variant===1&&<Ball p={[.18,.18,-.13]} s={[.13,.16,.12]} c="#7e4d37"/>}
          {variant===3&&<><Ball p={[0,.17,0]} s={[.266,.138,.24]} c={theme.blue}/><Box p={[0,.13,.19]} s={[.43,.04,.27]} c={theme.blue}/></>}
          {[-1,1].map(x=><group key={x}>
            <Ball p={[x*.092,.026,.224]} s={[.032,.036,.019]} c="#26323e"/>
            <Ball p={[x*.092-.008,.038,.24]} s={[.007,.008,.004]} c="#ffffff"/>
            <Ball p={[x*.098,.089,.221]} s={[.038,.009,.012]} c={variant===2?'#90857f':'#554238'}/>
          </group>)}
          {role!=='doctor'&&<Ball p={[0,-.033,.232]} s={[.039,.033,.033]} c={skin}/>}
          {role==='doctor'?<Box p={[0,-.09,.215]} s={[.29,.12,.045]} c="#aee2e4"/>:<Ball p={[0,-.095,.217]} s={[.043,.018,.02]} c="#873e3b"/>}
          {role==='receptionist'&&<><Ball p={[-.23,.015,0]} s={[.067,.096,.075]} c={theme.ink}/><Box p={[-.18,-.055,.16]} s={[.2,.026,.025]} c={theme.ink} yaw={-.4}/></>}
        </ClayBatch></group>
        {[-1,1].map((side,i)=><group key={side} position={[side*.31,1.14,0]} ref={node=>{if(node)arms.current[i]=node}}>
          <ClayBatch>
          <Ball p={[0,-.21,0]} s={[.178,.245,.183]} kind="capsule" c={coat}/>
          <Ball p={[0,-.417,0]} s={[.089,.06,.094]} c={coat}/>
          <Ball p={[0,-.469,.003]} s={[.072,.085,.070]} c={skin}/>
          <Ball p={[-.053,-.458,.031]} s={[.031,.051,.033]} c={skin}/>
          <Ball p={[0,-.518,.043]} s={[.061,.036,.041]} c={skinShade}/>
          </ClayBatch>
          {i===1&&(motion==='phone'||motion==='buzz')&&<group rotation-x={1.1}><Phone p={[0,-.46,.32]}/></group>}
          {i===0&&variant===2&&<Box p={[-.1,-.62,.09]} s={[.045,.78,.045]} c="#834f32"/>}
        </group>)}
        {[-1,1].map((side,i)=><group key={side} position={[side*.153,.68,0]} ref={node=>{if(node)legs.current[i]=node}}>
          <ClayBatch>
            <Ball p={[0,-.146,0]} s={[.22,.181,.217]} kind="capsule" c={role==='doctor'?'#a9ccd0':'#495469'}/>
          </ClayBatch>
          <group position={[0,-.305,.01]} ref={node=>{if(node)knees.current[i]=node}}>
            <ClayBatch>
              <Ball p={[0,-.143,0]} s={[.184,.162,.18]} kind="capsule" c={role==='doctor'?'#a9ccd0':'#495469'}/>
              <Box p={[0,-.32,.052]} s={[.212,.139,.299]} c="#38434c" r={.061}/>
              <Box p={[0,-.373,.052]} s={[.213,.044,.296]} c="#e5ece4" r={.021}/>
              {[-.015,.029,.069].map(z=><Box key={z} p={[0,-.255,z]} s={[.082,.014,.013]} c="#b0c2c7" r={.006}/>)}
            </ClayBatch>
          </group>
        </group>)}
        {role==='doctor'&&<><mesh position={[0,.99,.19]}><torusGeometry args={[.13,.022,6,18,5.5]}/><meshStandardMaterial color={theme.ink}/></mesh><Label p={[.17,1.07,.195]} text="+" bg={theme.teal} fg="#ffffff" w={.16} h={.15} size={270}/></>}
      </>}
    </group>
  </group>
}
const availability = new Map<string,Promise<boolean>>()
function useModel(role:string) {
  const [url,setUrl]=useState('')
  useEffect(()=>{
    const path=`/models/${role}.glb`
    if(!availability.has(role)) availability.set(role,fetch(path,{method:'HEAD'}).then(r=>r.ok&&!r.headers.get('content-type')?.includes('text/html')).catch(()=>false))
    let live=true
    availability.get(role)!.then(found=>{if(live&&found)setUrl(path)})
    return ()=>{live=false}
  },[role])
  return url
}
function Model({url}:{url:string}) {
  const {scene}=useGLTF(url)
  const copy=useMemo(()=>scene.clone(true),[scene])
  return <primitive object={copy}/>
}
export function Gate({from,to,action=false,children}:{from:number;to:number;action?:boolean;children:SuspenseProps['children']}) {
  const group=useRef<T.Group>(null!)
  useFrame(()=>{
    if(!group.current) return
    const state=useStory.getState()
    const time=action?state.actionTime:state.time
    group.current.visible=time>=from&&time<to
  })
  return <group ref={group} visible={false}>{children}</group>
}

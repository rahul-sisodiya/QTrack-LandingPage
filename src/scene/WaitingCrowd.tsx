import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { useStory } from '../store'
import { theme } from '../story/theme'
import { getShadowMaterial, Person, shadowGeometry, type P } from './Clay'

type VisitorLook = {
  skin: string
  shirt: string
  hair: string
  style: 'sweater' | 'jacket' | 'hoodie'
  cut: 'swept' | 'curls' | 'cap' | 'bob'
  seated?: boolean
  prop?: 'phone' | 'book'
}
type Visitor = { position: P; heading: number; size: number }

const groups: { look: VisitorLook; visitors: Visitor[] }[] = [
  {
    look: { skin: '#bd825f', shirt: '#c87267', hair: '#352d38', style: 'sweater', cut: 'bob', seated: true, prop: 'book' },
    visitors: [
      { position: [-4.87, .29, -.44], heading: .17, size: .91 },
      { position: [-2.88, .29, -.44], heading: -.16, size: .86 },
    ],
  },
  {
    look: { skin: '#eab48a', shirt: '#4d8584', hair: '#b5a194', style: 'jacket', cut: 'swept', seated: true, prop: 'phone' },
    visitors: [
      { position: [-4.34, .29, -.44], heading: -.25, size: .87 },
      { position: [-3.37, .29, -.44], heading: .08, size: .91 },
    ],
  },
  {
    look: { skin: '#925b45', shirt: '#e3a64b', hair: '#30262c', style: 'hoodie', cut: 'curls' },
    visitors: [
      { position: [-2.18, .29, -.43], heading: -.26, size: .94 },
      { position: [-5.10, .29, .78], heading: .11, size: .91 },
      { position: [-2.51, .29, .78], heading: -.35, size: .83 },
      { position: [-4.47, .29, 1.92], heading: .23, size: .9 },
    ],
  },
  {
    look: { skin: '#edbb9c', shirt: '#698cba', hair: '#624334', style: 'jacket', cut: 'swept', prop: 'phone' },
    visitors: [
      { position: [-1.49, .29, -.49], heading: .31, size: .89 },
      { position: [-4.45, .29, .73], heading: .28, size: .86 },
      { position: [-1.87, .29, .77], heading: -.24, size: .95 },
      { position: [-3.82, .29, 1.89], heading: -.28, size: .80 },
    ],
  },
  {
    look: { skin: '#d19774', shirt: '#8975a1', hair: '#324f70', style: 'hoodie', cut: 'cap' },
    visitors: [
      { position: [-.74, .29, -.43], heading: -.46, size: .86 },
      { position: [-3.79, .29, .78], heading: .10, size: .82 },
      { position: [-1.23, .29, .77], heading: .25, size: .89 },
    ],
  },
  {
    look: { skin: '#a56b57', shirt: '#779a77', hair: '#413039', style: 'sweater', cut: 'bob' },
    visitors: [
      { position: [-.09, .29, -.49], heading: .22, size: .89 },
      { position: [-3.15, .29, .74], heading: -.38, size: .92 },
      { position: [-.60, .29, .80], heading: -.12, size: .83 },
      { position: [-5.16, .29, 1.89], heading: -.16, size: .84 },
    ],
  },
]

const visitorCount = groups.reduce((count, group) => count + group.visitors.length, 0)

function visitorGeometry(look: VisitorLook) {
  const sphere = new T.SphereGeometry(1, 14, 10)
  const detail = new T.SphereGeometry(1, 9, 7)
  const part = new T.Object3D()
  const pieces: T.BufferGeometry[] = []
  const tint = new T.Color()
  const trim = new T.Color(look.shirt).multiplyScalar(.74)
  const skinShade = new T.Color(look.skin).lerp(new T.Color('#a95549'), .19)
  const trousers = '#4f5c72'
  const lift = look.seated ? -.29 : 0

  function add(geometry: T.BufferGeometry, position: P, scale: P, color: T.ColorRepresentation, rotation: P) {
    part.position.set(...position)
    part.scale.set(...scale)
    part.rotation.set(...rotation)
    part.updateMatrix()
    const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    copy.applyMatrix4(part.matrix)
    tint.set(color)
    const rgb = new Float32Array(copy.attributes.position.count * 3)
    for (let index = 0; index < rgb.length; index += 3) {
      rgb[index] = tint.r
      rgb[index + 1] = tint.g
      rgb[index + 2] = tint.b
    }
    copy.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(copy)
  }
  function ellipsoid(p: P, s: P, c: T.ColorRepresentation, rotation: P = [0, 0, 0]) {
    add(Math.max(...s) <= .09 ? detail : sphere, p, s, c, rotation)
  }
  function rounded(p: P, s: P, c: T.ColorRepresentation, radius: number, rotation: P = [0, 0, 0]) {
    const geometry = new RoundedBoxGeometry(...s, 1, radius)
    add(geometry, p, [1, 1, 1], c, rotation)
    geometry.dispose()
  }

  rounded([0, .94+lift, 0], [.52, .55, .35], look.shirt, .112)
  rounded([0, .701+lift, .018], [.49, .065, .33], trim, .030)
  ellipsoid([0, 1.21+lift, .015], [.10, .122, .105], look.skin)
  if (look.style === 'hoodie') {
    ellipsoid([0, 1.15+lift, -.07], [.238, .116, .133], trim)
    rounded([0, .802+lift, .171], [.266, .128, .04], trim, .019)
    for (const side of [-1, 1]) {
      rounded([side*.062, 1.052+lift, .184], [.016, .145, .018], '#faf0d8', .007, [0, 0, side*.12])
    }
  } else if (look.style === 'jacket') {
    rounded([0, .961+lift, .177], [.125, .445, .027], '#f4e8d4', .012)
    for (const side of [-1, 1]) {
      rounded([side*.079, 1.074+lift, .191], [.070, .223, .022], trim, .01, [0, 0, side*.28])
    }
    rounded([.141, .891+lift, .179], [.105, .016, .024], trim, .007)
  } else {
    rounded([0, 1.151+lift, .121], [.29, .077, .09], trim, .034)
  }

  const head = 1.434 + lift
  ellipsoid([0, head, 0], [.235, .248, .215], look.skin)
  for (const side of [-1, 1]) {
    ellipsoid([side*.219, head-.017, .005], [.048, .062, .048], look.skin)
    ellipsoid([side*.227, head-.024, .039], [.018, .031, .015], skinShade)
    ellipsoid([side*.081, head+.025, .200], [.026, .031, .020], '#272b35')
    ellipsoid([side*.081-.006, head+.034, .218], [.007, .007, .005], '#fff9ed')
    ellipsoid([side*.084, head+.071, .196], [.032, .008, .014], look.hair, [0,0,side*.1])
  }
  ellipsoid([0, head-.032, .220], [.035, .033, .030], look.skin)
  ellipsoid([0, head-.083, .197], [.040, .012, .013], '#925548')
  if (look.cut === 'cap') {
    ellipsoid([0, head+.167, -.012], [.240, .104, .215], look.hair)
    rounded([0, head+.134, .167], [.345, .037, .196], look.hair, .018)
    rounded([0, head+.179, .193], [.073, .035, .015], '#e0c3a0', .007)
  } else {
    ellipsoid([0, head+.12, -.077], [.242, .16, .199], look.hair)
    if (look.cut === 'curls') {
      for (const offset of [-2,-1,0,1,2]) {
        ellipsoid([offset*.074, head+.178+(2-Math.abs(offset))*.021, .073], [.088, .099, .108], look.hair)
      }
    } else if (look.cut === 'swept') {
      ellipsoid([-.050, head+.181, .090], [.187, .108, .132], look.hair, [0, .12, .21])
      ellipsoid([.141, head+.128, .058], [.083, .134, .115], look.hair)
    } else {
      ellipsoid([-.056, head+.181, .067], [.177, .102, .123], look.hair, [0,0,.20])
      for (const side of [-1,1]) {
        ellipsoid([side*.186, head-.049, -.073], [.091, .182, .122], look.hair)
      }
    }
  }

  for (const side of [-1, 1]) {
    const holding = look.prop === 'book' || (look.prop === 'phone' && side === 1)
    ellipsoid([side*.269, .981+lift, .014], [.095, .211, .093], look.shirt, [holding?-.28:0,0,side*.12])
    ellipsoid([side*(holding?.225:.288), .785+lift, holding?.181:.029], [.082,.143,.087], look.shirt, [holding?-.81:-.11,0,side*-.09])
    ellipsoid([side*(holding?.192:.291), .701+lift, holding?.294:.040], [.060,.075,.057], look.skin, [holding?-.65:0,0,0])
    if (look.seated) {
      ellipsoid([side*.111, .518, .084], [.099, .206, .106], trousers, [-1.09,0,0])
      ellipsoid([side*.111, .322, .236], [.082, .221, .084], trousers)
      rounded([side*.112,.113,.287], [.168,.122,.245], '#384855', .047)
      rounded([side*.112,.065,.284], [.170,.043,.249], '#e3e5dc', .020)
    } else {
      ellipsoid([side*.111, .426, .006], [.10, .277, .104], trousers, [0,0,side*.028])
      ellipsoid([side*.117, .237, .016], [.087,.181,.085], trousers)
      rounded([side*.123,.069,.065], [.175,.130,.257], '#384855', .048)
      rounded([side*.123,.013,.065], [.177,.04,.261], '#e3e5dc', .019)
    }
  }

  if (look.prop === 'phone') {
    rounded([.169,.763+lift,.340], [.155,.250,.032], '#30444e', .015, [-.32,-.14,.20])
    rounded([.169,.766+lift,.358], [.121,.204,.016], '#79c4b4', .007, [-.32,-.14,.20])
  } else if (look.prop === 'book') {
    rounded([0,.701+lift,.339], [.340,.237,.033], '#346e87', .015, [-.39,0,.05])
    rounded([0,.715+lift,.358], [.301,.207,.018], '#f5e7cc', .007, [-.39,0,.05])
  }

  const combined = mergeGeometries(pieces)!
  pieces.forEach(piece => piece.dispose())
  sphere.dispose()
  detail.dispose()
  return combined
}

export function WaitingCrowd({reduce}:{reduce:boolean}) {
  const models=useMemo(()=>groups.map(({look})=>visitorGeometry(look)),[])
  const material=useMemo(()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.82}),[])
  const instances=useRef<T.InstancedMesh[]>([])
  const pose=useMemo(()=>new T.Object3D(),[])
  const foreground=useRef<T.Group>(null!)
  const shadows=useRef<T.InstancedMesh>(null!)

  useEffect(()=>()=>{models.forEach(model=>model.dispose());material.dispose()},[material,models])

  useFrame(({clock})=>{
    const t=useStory.getState().time
    if(t<.45||t>3.19)return
    const visibility=1-T.MathUtils.smoothstep(t,2.80,3.18)
    if(foreground.current){
      foreground.current.visible=visibility>.035
      foreground.current.scale.setScalar(visibility)
    }
    let shadowIndex = 0
    groups.forEach(({visitors,look},group)=>{
      const batch=instances.current[group]
      if(!batch)return
      batch.visible=visibility>.035
      if(!batch.visible)return
      visitors.forEach(({position,heading,size},index)=>{
        const pulse=reduce?0:Math.sin(clock.elapsedTime*(1.24+index*.15)+group*2.1+index*1.7)
        pose.position.set(position[0]+pulse*.009,position[1],position[2])
        pose.rotation.set(pulse*(look.seated?.013:.024),heading+pulse*.052,pulse*.021)
        pose.scale.set(size*visibility,size*visibility*(1+pulse*.012),size*visibility)
        pose.updateMatrix()
        batch.setMatrixAt(index,pose.matrix)
        if (shadows.current) {
          const radius = size * visibility
          pose.position.set(position[0]+pulse*.009,.307,position[2]+(look.seated?.26:.055)*size)
          pose.rotation.set(0,heading,0)
          pose.scale.set(radius*.36,1,radius*(look.seated?.26:.30))
          pose.updateMatrix()
          shadows.current.setMatrixAt(shadowIndex++,pose.matrix)
        }
      })
      batch.instanceMatrix.needsUpdate=true
      batch.computeBoundingSphere()
    })
    if (shadows.current) {
      shadows.current.count = shadowIndex
      shadows.current.instanceMatrix.needsUpdate = true
    }
  })

  return <>
    <instancedMesh ref={shadows} args={[shadowGeometry,getShadowMaterial(),visitorCount]} frustumCulled={false}/>
    {groups.map(({visitors},index)=><instancedMesh key={index} args={[models[index],material,visitors.length]}
      ref={mesh=>{if(mesh)instances.current[index]=mesh}}/>)}
    <group position={[-2,.28,1.94]}>
      <group ref={foreground}>
        {[-1.19,-.55,.12,.80,1.49].map((x,i)=><Person key={i} p={[x,0,.07*(i%2)]} c={theme.clothes[i]} skin={theme.skin[i%4]}
          scale={.70+i%3*.068} yaw={i%2?.32:-.24} variant={i%4} motion={i%2?'phone':'idle'} reduce={reduce}/>)}
      </group>
    </group>
  </>
}

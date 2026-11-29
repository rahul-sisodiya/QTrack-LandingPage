import { Component, lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './style.css'
import QTrackLoader from './ui/QTrackLoader'
import { audiences, chapters } from './story/chapters'
import { jump, startStory } from './story/timeline'
import { useStory } from './store'
import { isDayPart, selectDayPart } from './story/daylight'
import LightingPreview, { type LightingMode } from './ui/LightingPreview'

const params = new URLSearchParams(location.search)
const preview = params.get('lighting')
const showLightingPreview = params.get('preview') === '1'
const initialMode: LightingMode = isDayPart(preview) ? preview : preview === 'auto' ? 'auto' : 'night'
const initialPart = selectDayPart(new Date(), initialMode)
document.documentElement.dataset.lighting = initialPart

const Stage = memo(lazy(() => import('./scene/World')))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const debug = params.has('debug')
class StageBoundary extends Component<{ children: ReactNode; fail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.fail() }
  render() { return this.state.failed ? null : this.props.children }
}
const getChapter = (time: number) => Math.min(chapters.length - 1, Math.floor(time))
function DebugReadout() {
  const time = useStory(s => s.time)
  const actionTime = useStory(s => s.actionTime)
  const stats = useStory(s => `${s.fps} / ${s.draws} / ${s.triangles}`)
  return <output className="debug" data-time={time} data-action-time={actionTime}>{chapters[getChapter(time)].label} · {time.toFixed(2)} · FPS / draws / triangles {stats}</output>
}
function App() {
  const track = useRef<HTMLElement>(null)
  const [{mode:lightingMode,part:dayPart}, setLighting] = useState({mode:initialMode,part:initialPart})
  useLayoutEffect(() => { document.documentElement.dataset.lighting = dayPart }, [dayPart])
  const selectLighting = (mode: LightingMode) => setLighting({mode,part:selectDayPart(new Date(), mode)})
  const focusChapter = useRef<'hero' | 'finale' | null>(null)
  const [enabled, enable] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, fail] = useState(false)
  const markReady = useCallback(() => setReady(true), [])
  const markFailed = useCallback(() => fail(true), [])
  const [reduce, setReduce] = useState(reduced.matches)
  const index = useStory(s => getChapter(s.time))
  const menu = useRef<HTMLDetailsElement>(null)
  const menuButton = useRef<HTMLElement>(null)
  const notification = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  useEffect(() => {
    const panels = [...(track.current?.querySelectorAll<HTMLElement>('.chapter') ?? [])]
    return useStory.subscribe((state, previous) => {
      const actionTime = ready && !failed ? state.actionTime : state.time
      if (notification.current) notification.current.hidden = actionTime < 5.24 || actionTime > 5.45
      if (state.time === previous.time) return
      const current = getChapter(state.time)
      const phase = state.time - current
      const enter = current === 0 ? 1 : .25 + phase * 4.2
      const exit = current === chapters.length - 1 ? 1 : .25 + (1 - phase) * 4.6
      const opacity = reduce ? 1 : Math.min(1, enter, exit)
      panels[current]?.style.setProperty('--chapter-opacity', String(opacity))
    })
  }, [reduce, ready, failed])
  useEffect(() => {
    const listener = () => setReduce(reduced.matches)
    reduced.addEventListener('change', listener)
    const probe = document.createElement('canvas')
    const context = params.has('poster') ? null : probe.getContext('webgl2')
    if (context) {
      context.getExtension('WEBGL_lose_context')?.loseContext()
      enable(true)
    } else fail(true)
    return () => reduced.removeEventListener('change', listener)
  }, [])
  useEffect(() => { if (track.current) return startStory(track.current, reduce) }, [reduce])
  useEffect(() => {
    const target = focusChapter.current
    if (target !== chapters[index].id) return
    focusChapter.current = null
    document.getElementById(`${target}-title`)?.focus({ preventScroll: true })
  }, [index])
  const chapter = chapters[index]
  const poster = chapter.id
  const dedicatedNightPoster = dayPart === 'night' && (poster === 'hero' || poster === 'finale')
  const posterPrefix = dedicatedNightPoster ? 'night-' : ''
  const show = (id: string) => {
    const bookend = id === 'hero' || id === 'finale'
    focusChapter.current = bookend && chapter.id !== id ? id : null
    if (bookend && chapter.id === id) document.getElementById(`${id}-title`)?.focus({ preventScroll: true })
    jump(id, bookend)
    if (menu.current?.open) {
      menu.current.open = false
      if (!bookend) menuButton.current?.focus({ preventScroll: true })
    }
  }
  return <>
    <div className="backdrop" aria-hidden="true">
      {failed && <div className={`poster${dedicatedNightPoster ? ' night-poster' : ''}`} style={{ '--desktop-poster': `url(/posters/${posterPrefix}${poster}.jpg)`, '--mobile-poster': `url(/posters/${posterPrefix}mobile-${poster}.jpg)` } as CSSProperties} />}
      <div className={ready && !failed ? 'render ready' : 'render'}>
        {enabled && !failed && <StageBoundary fail={markFailed}><Suspense fallback={null}><Stage dayPart={dayPart} reduce={reduce} ready={markReady} fail={markFailed} /></Suspense></StageBoundary>}
      </div>
      <div className={`veil left ${chapter.side === 'left' ? 'shown' : ''}`} />
      <div className={`veil right ${chapter.side === 'right' ? 'shown' : ''}`} />
    </div>
    {ready && !failed && <div className="story-notification" hidden ref={notification} aria-hidden="true">
      <img src="/posters/mobile-phone.jpg" loading="lazy" alt="" />
      <div><img src="/brand/qtrack-icon.svg" alt="" /><strong>Your turn</strong><span>Token A-14</span></div>
    </div>}
    <header className="top">
      <a href="#hero" className="wordmark" aria-label="QTrack home" onClick={e => { e.preventDefault(); show('hero') }}><img src={dayPart === 'night' ? "/brand/qtrack-wordmark-night.svg" : "/brand/qtrack-logo.svg"} alt="" width="125" height="36"/></a>
      <details className="chapter-menu" ref={menu} onKeyDown={event => {
        if (event.key === 'Escape' && menu.current?.open) {
          menu.current.open = false
          menuButton.current?.focus()
        }
      }}>
        <summary ref={menuButton}>Chapters <span className="chevron" aria-hidden="true" /></summary>
        <nav aria-label="Story chapters">{chapters.map(({id,label}, i) => <a key={id} href={`#${id}`} aria-current={i === index ? 'step' : undefined} onClick={e => { e.preventDefault(); show(id) }}><span className="chapter-dot" aria-hidden="true"/>{label}</a>)}</nav>
      </details>
      <a className="pill outline" href="/clinic">For clinics</a>
    </header>
    {showLightingPreview && <LightingPreview mode={lightingMode} select={selectLighting}/>}
    <a className="skip" href="#finale" onClick={e => { e.preventDefault(); show('finale') }}>Skip the animation</a>
    <nav className="rail" aria-label="Chapter shortcuts">{chapters.map(({id,label}, i) => <a key={id} href={`#${id}`} aria-label={label} aria-current={i === index ? 'step' : undefined} data-passed={i <= index} onClick={e => { e.preventDefault(); show(id) }}><span className="rail-dot"/><span className="rail-label" aria-hidden="true">{label}</span></a>)}</nav>
    {!ready && !failed && <div className="loader"><QTrackLoader size={84} label="Loading the story" /></div>}
    <main ref={track}>{chapters.map((item, i) => {
      const active = i === index
      const Tag = i === 0 ? 'h1' : 'h2'
      return <section id={item.id} key={item.id} style={{height: `${item.height}svh`}} aria-labelledby={`${item.id}-title`}>
        <div className={`chapter ${item.side} ${active ? 'active' : ''} ${item.id}`}>
          <Tag id={`${item.id}-title`} tabIndex={item.id === 'hero' || item.id === 'finale' ? -1 : undefined}>{i === 0 ? <>{item.title.split(' QTrack')[0]}{item.title.includes(' QTrack') && <><br/><em>{item.title.slice(item.title.indexOf(' QTrack')+1)}</em></>}</> : item.title}</Tag>
          {i === 0 && <p className="hero-summary">Take a token on your phone and see when it’s your turn.</p>}
          {item.copy && <p className={i === 0 ? 'scroll-cue' : undefined}>
            {i === 0 && <span className="scroll-cue-icon" aria-hidden="true">↓</span>}
            {item.copy}
          </p>}
          {item.id === 'finale' && <><div className="actions"><a className="pill primary" href="/patient">Take a token</a><a className="pill outline" href="/clinic">Register your clinic</a></div><dl>{audiences.map(([who, copy]) => <div key={who}><dt>{who}</dt><dd>{copy}</dd></div>)}</dl><a className="replay" href="#hero" onClick={e => { e.preventDefault(); show('hero') }}>Replay the story</a></>}
        </div>
      </section>
    })}</main>
    {debug && <DebugReadout />}
  </>
}
createRoot(document.getElementById('root')!).render(<App />)

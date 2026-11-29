import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { useStory } from '../store'
import { chapters } from './chapters'

gsap.registerPlugin(ScrollTrigger)
let lenis: Lenis | undefined
let story: gsap.core.Timeline | undefined
export function startStory(root: HTMLElement, reduce: boolean) {
  const clock = { time: 0 }
  if (!reduce) lenis = new Lenis({ smoothWheel: false })
  const tick = (seconds: number) => lenis?.raf(seconds * 1000)
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
  }
  story = gsap.timeline({ scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : .24 },
    onUpdate: () => useStory.setState({ time: clock.time }) })
  const segments = [...root.querySelectorAll<HTMLElement>('section')]
  chapters.forEach(({id}, index) => {
    story?.addLabel(id, story.duration())
    story?.to(clock, { time: index + 1, duration: segmentLength(segments, index) / 100, ease: 'none' })
  })
  const onResize = () => {
    const tweens = story?.getChildren(false, true, false) || []
    let offset = 0
    tweens.forEach((tween, index) => {
      const duration = segmentLength(segments, index) / 100
      story?.addLabel(chapters[index].id, offset)
      tween.startTime(offset).duration(duration)
      offset += duration
    })
    ScrollTrigger.refresh()
  }
  window.addEventListener('resize', onResize)
  return () => {
    window.removeEventListener('resize', onResize)
    gsap.ticker.remove(tick)
    lenis?.destroy()
    lenis = undefined
    story?.scrollTrigger?.kill()
    story?.kill()
    story = undefined
  }
}
function segmentLength(segments: HTMLElement[], index: number) {
  const start = segments[index].offsetTop
  const end = segments[index + 1]?.offsetTop ?? (segments[index].parentElement!.offsetHeight - window.innerHeight)
  return Math.max(1, end - start)
}

export function jump(id: string, immediate = false) {
  const target = document.getElementById(id)
  if (!target) return
  const available = (target.nextElementSibling as HTMLElement | null)?.offsetTop
    ?? (target.parentElement!.offsetHeight - window.innerHeight)
  const settle = id === chapters[0].id ? 0 : Math.max(7, (available - target.offsetTop) * .255)
  const top = target.offsetTop + settle
  if (lenis) lenis.scrollTo(top, { immediate, duration: .74 })
  else window.scrollTo({ top, behavior: 'instant' })
}

import { useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import ExascaleScene3D from './components/ExascaleScene3D'
import Navbar from './components/Navbar'
import StoryChapterRail from './components/StoryChapterRail'
import HeroNozzleSection from './components/HeroNozzleSection'
import ExperienceSection from './components/ExperienceSection'
import ResearchAndSplitSection from './components/ResearchAndSplitSection'
import FooterSection from './components/FooterSection'

export default function App() {
  const lenisRef = useRef(null)
  const progressBarRef = useRef(null)
  const preferredSplitSectionRef = useRef('projects')

  // Shared 60fps scroll & interactive GPU focus ref (zero React re-renders in useFrame)
  const storyRef = useRef({
    progress: 0,
    activePubIndex: 0,
    hoveredPubIndex: null,
  })

  const [activeSection, setActiveSection] = useState('hero')
  const [activePubIndex, setActivePubIndex] = useState(0)
  const [hoveredPubIndex, setHoveredPubIndex] = useState(null)

  // Keep storyRef synced cleanly with publication hover/select interactions
  useEffect(() => {
    storyRef.current.activePubIndex = activePubIndex
  }, [activePubIndex])

  useEffect(() => {
    storyRef.current.hoveredPubIndex = hoveredPubIndex
  }, [hoveredPubIndex])

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    // Cache layout metrics outside the scroll hot path -> ZERO forced layout reflows during scroll
    const metrics = {
      maxScroll: 1,
      innerHeight: window.innerHeight,
      isSideBySide: window.innerWidth >= 1024,
      expTop: Infinity,
      resTop: Infinity,
      projTop: Infinity,
      honTop: Infinity,
      eduTop: Infinity,
    }

    const measureLayout = () => {
      const scrollY = window.scrollY
      metrics.innerHeight = window.innerHeight
      metrics.isSideBySide = window.innerWidth >= 1024
      metrics.maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      )
      const getTop = (id) => {
        const el = document.getElementById(id)
        return el ? el.getBoundingClientRect().top + scrollY : Infinity
      }
      metrics.expTop = getTop('experience')
      metrics.resTop = getTop('research')
      metrics.projTop = getTop('projects')
      metrics.honTop = getTop('honors')
      metrics.eduTop = getTop('education')
    }

    let lastScrollY = -1
    const updateScrollMetrics = (rawScrollY) => {
      const scrollY =
        typeof rawScrollY === 'number' ? rawScrollY : window.scrollY
      if (Math.abs(scrollY - lastScrollY) < 0.05) return
      lastScrollY = scrollY

      const ratio = Math.max(0, Math.min(1, scrollY / metrics.maxScroll))

      // Drive 5-act 3D camera progress directly at 60fps with zero DOM reads or React churn
      storyRef.current.progress = ratio

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`
      }

      const threshold = 165
      const nearBottom = scrollY >= metrics.maxScroll - 48

      let nextSection = 'hero'
      if (
        nearBottom ||
        metrics.eduTop - scrollY <= metrics.innerHeight * 0.52
      ) {
        nextSection = 'education'
      } else if (
        !metrics.isSideBySide &&
        metrics.honTop - scrollY <= threshold
      ) {
        nextSection = 'honors'
      } else if (metrics.projTop - scrollY <= threshold) {
        nextSection = metrics.isSideBySide
          ? preferredSplitSectionRef.current
          : 'projects'
      } else if (metrics.resTop - scrollY <= threshold) {
        nextSection = 'research'
      } else if (metrics.expTop - scrollY <= threshold) {
        nextSection = 'experience'
      }
      setActiveSection((prev) => (prev === nextSection ? prev : nextSection))
    }

    measureLayout()
    updateScrollMetrics(window.scrollY)

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0.01 : 0.92,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: !prefersReducedMotion,
      wheelMultiplier: 0.88,
      touchMultiplier: 1.35,
    })

    lenisRef.current = lenis
    lenis.on('scroll', (e) => {
      updateScrollMetrics(e.scroll)
    })

    let rafId = 0
    const onRaf = (time) => {
      lenis.raf(time)
      rafId = window.requestAnimationFrame(onRaf)
    }
    rafId = window.requestAnimationFrame(onRaf)

    const onNativeScroll = () => updateScrollMetrics(window.scrollY)
    const onResize = () => {
      measureLayout()
      lastScrollY = -1
      updateScrollMetrics(window.scrollY)
    }

    window.addEventListener('scroll', onNativeScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize)
      resizeObserver.observe(document.documentElement)
    }

    return () => {
      window.cancelAnimationFrame(rafId)
      resizeObserver?.disconnect()
      window.removeEventListener('scroll', onNativeScroll)
      window.removeEventListener('resize', onResize)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  const handleNavigate = useCallback((sectionId) => {
    if (sectionId === 'projects' || sectionId === 'honors') {
      preferredSplitSectionRef.current = sectionId
      setActiveSection(sectionId)
    }

    const target = document.getElementById(sectionId)
    if (!target) return

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, {
        offset: sectionId === 'hero' ? 0 : -16,
        duration: prefersReducedMotion ? 0 : 1.15,
      })
    } else {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    }
  }, [])

  return (
    <div className="relative min-h-screen bg-[#07080A] text-[#F3F4F6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-[6px] focus:bg-[#F3F4F6] focus:text-[#07080A] focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Persistent Full-Viewport Real-Time 3D WebGL 5-Act World */}
      <ExascaleScene3D
        storyRef={storyRef}
        onHoverNode={setHoveredPubIndex}
        onSelectNode={setActivePubIndex}
      />

      <Navbar
        activeSection={activeSection}
        progressBarRef={progressBarRef}
        onNavigate={handleNavigate}
      />

      <main id="main-content">
        <HeroNozzleSection onNavigate={handleNavigate} />
        <ExperienceSection />
        <ResearchAndSplitSection
          activePubIndex={activePubIndex}
          hoveredPubIndex={hoveredPubIndex}
          onHoverPubIndex={setHoveredPubIndex}
          onSelectPubIndex={setActivePubIndex}
        />
      </main>

      <FooterSection onNavigate={handleNavigate} />

      <StoryChapterRail
        activeSection={activeSection}
        onNavigate={handleNavigate}
      />
    </div>
  )
}

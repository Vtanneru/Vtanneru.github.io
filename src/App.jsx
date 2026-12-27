import { useCallback, useEffect, useRef, useState } from 'react'
import ExascaleScene3D from './components/ExascaleScene3D'
import Navbar from './components/Navbar'
import StoryChapterRail from './components/StoryChapterRail'
import HeroNozzleSection from './components/HeroNozzleSection'
import ExperienceSection from './components/ExperienceSection'
import ResearchAndSplitSection from './components/ResearchAndSplitSection'
import FooterSection from './components/FooterSection'

export default function App() {
  const progressBarRef = useRef(null)
  const preferredSplitSectionRef = useRef('projects')

  // Shared 60/120fps scroll & interactive GPU focus ref (read directly inside R3F useFrame)
  const storyRef = useRef({
    progress: 0,
    maxScroll: 1,
    activePubIndex: 0,
    hoveredPubIndex: null,
  })

  const [activeSection, setActiveSection] = useState('hero')
  const [activePubIndex, setActivePubIndex] = useState(0)
  const [hoveredPubIndex, setHoveredPubIndex] = useState(null)

  useEffect(() => {
    storyRef.current.activePubIndex = activePubIndex
  }, [activePubIndex])

  useEffect(() => {
    storyRef.current.hoveredPubIndex = hoveredPubIndex
  }, [hoveredPubIndex])

  useEffect(() => {
    // Native browser compositor scrolling (ZERO wheel hijacking, ZERO main-thread scroll blocks!)
    // Cache layout metrics outside scroll hot path -> ZERO forced layout reflows during scroll.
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
      storyRef.current.maxScroll = metrics.maxScroll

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

    let rafPending = false
    const syncScrollState = () => {
      rafPending = false
      const scrollY = window.scrollY
      const ratio = Math.max(0, Math.min(1, scrollY / metrics.maxScroll))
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

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true
        window.requestAnimationFrame(syncScrollState)
      }
    }

    const onResize = () => {
      measureLayout()
      syncScrollState()
    }

    measureLayout()
    syncScrollState()

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize)
      resizeObserver.observe(document.documentElement)
    }

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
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

    const top =
      sectionId === 'hero'
        ? 0
        : Math.max(0, target.getBoundingClientRect().top + window.scrollY - 16)

    window.scrollTo({
      top,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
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

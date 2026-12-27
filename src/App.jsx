import { useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import ExascaleScene3D from './components/ExascaleScene3D'
import Navbar from './components/Navbar'
import StoryChapterRail from './components/StoryChapterRail'
import HeroNozzleSection from './components/HeroNozzleSection'
import ExperienceSection from './components/ExperienceSection'
import ResearchAndSplitSection from './components/ResearchAndSplitSection'
import FooterSection from './components/FooterSection'

gsap.registerPlugin(ScrollTrigger)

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

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0.01 : 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: !prefersReducedMotion,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
    })

    lenisRef.current = lenis
    lenis.on('scroll', ScrollTrigger.update)

    const rafCallback = (time) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(rafCallback)
    gsap.ticker.lagSmoothing(0)

    const handleScrollMetrics = () => {
      const scrollY = window.scrollY
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      )
      const ratio = Math.max(0, Math.min(1, scrollY / maxScroll))

      // Drive 5-act 3D camera progress directly at 60fps with zero React state churn
      storyRef.current.progress = ratio

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`
      }

      const expEl = document.getElementById('experience')
      const resEl = document.getElementById('research')
      const projEl = document.getElementById('projects')
      const honEl = document.getElementById('honors')
      const eduEl = document.getElementById('education')

      const threshold = 165
      const isSideBySide = window.innerWidth >= 1024
      const nearBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 48

      let nextSection = 'hero'
      if (
        nearBottom ||
        (eduEl && eduEl.getBoundingClientRect().top <= window.innerHeight * 0.52)
      ) {
        nextSection = 'education'
      } else if (
        !isSideBySide &&
        honEl &&
        honEl.getBoundingClientRect().top <= threshold
      ) {
        nextSection = 'honors'
      } else if (projEl && projEl.getBoundingClientRect().top <= threshold) {
        nextSection = isSideBySide
          ? preferredSplitSectionRef.current
          : 'projects'
      } else if (resEl && resEl.getBoundingClientRect().top <= threshold) {
        nextSection = 'research'
      } else if (expEl && expEl.getBoundingClientRect().top <= threshold) {
        nextSection = 'experience'
      }
      setActiveSection((prev) => (prev === nextSection ? prev : nextSection))
    }

    lenis.on('scroll', handleScrollMetrics)
    window.addEventListener('scroll', handleScrollMetrics, { passive: true })
    window.addEventListener('resize', handleScrollMetrics, { passive: true })
    handleScrollMetrics()

    const refreshTimeout = setTimeout(() => {
      ScrollTrigger.refresh()
    }, 250)

    return () => {
      clearTimeout(refreshTimeout)
      window.removeEventListener('scroll', handleScrollMetrics)
      window.removeEventListener('resize', handleScrollMetrics)
      lenis.off('scroll', handleScrollMetrics)
      lenis.off('scroll', ScrollTrigger.update)
      gsap.ticker.remove(rafCallback)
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

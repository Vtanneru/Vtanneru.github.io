import { useEffect, useRef, useState } from 'react'
import { Download, Menu, X } from 'lucide-react'
import { PROFILE } from '../data/resumeData'

const NAV_LINKS = [
  { id: 'experience', label: 'Experience' },
  { id: 'research', label: 'Research' },
  { id: 'projects', label: 'Projects' },
  { id: 'honors', label: 'Honors' },
  { id: 'education', label: 'Education' },
]

export default function Navbar({
  activeSection,
  progressBarRef,
  onNavigate,
}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const toggleBtnRef = useRef(null)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false)
        toggleBtnRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const handleLinkClick = (e, id) => {
    e.preventDefault()
    setMobileOpen(false)
    onNavigate(id)
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#07080A]/96 text-[#F3F4F6] border-b border-[#D8DEE8]/[0.11]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-6">
        <a
          href="#hero"
          onClick={(e) => handleLinkClick(e, 'hero')}
          aria-current={activeSection === 'hero' ? 'location' : undefined}
          className="inline-flex items-center min-h-[44px] font-display font-semibold tracking-[-0.02em] text-[15px] sm:text-base text-[#F3F4F6] whitespace-nowrap"
        >
          <span className="sm:hidden">{PROFILE.shortName}</span>
          <span className="hidden sm:inline">{PROFILE.name}</span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 xl:gap-8"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => handleLinkClick(e, link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`relative inline-flex items-center min-h-[44px] text-[15px] font-medium link-transition ${
                  isActive
                    ? 'text-[#F3F4F6]'
                    : 'text-[#8C939F] hover:text-[#F3F4F6]'
                }`}
              >
                {link.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[#A3C1E8]"
                  />
                )}
              </a>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={PROFILE.resumePdfPath}
            download="Venkateswarlu_Tanneru_Resume.pdf"
            className="btn-press btn-primary inline-flex items-center gap-2 px-3 sm:px-4 min-h-[44px] rounded-[6px] text-sm font-medium whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Download Resume PDF</span>
            <span className="sm:hidden">Resume PDF</span>
          </a>

          <button
            ref={toggleBtnRef}
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="btn-press btn-secondary lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-[6px]"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="mobile-drawer-enter lg:hidden border-t border-[#D8DEE8]/[0.11] bg-[#0E1116] px-4 py-3 space-y-1"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => handleLinkClick(e, link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`flex items-center min-h-[44px] px-3 rounded-[6px] text-base font-medium ${
                  isActive
                    ? 'bg-[#7AA2D4]/[0.14] text-[#F3F4F6]'
                    : 'text-[#8C939F]'
                }`}
              >
                {link.label}
              </a>
            )
          })}
        </nav>
      )}

      {/* Compositor-only scroll progress hairline */}
      <div className="absolute bottom-0 left-0 right-0 h-[1.5px] pointer-events-none">
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-[#7AA2D4]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </header>
  )
}

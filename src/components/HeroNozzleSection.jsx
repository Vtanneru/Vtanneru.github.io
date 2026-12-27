import { ArrowDown, Download, ExternalLink } from 'lucide-react'
import { PROFILE } from '../data/resumeData'

/**
 * Act I — CD Nozzle Ignition, Supersonic Takeoff & Pipeline Entry (0%–26% scroll).
 * Asymmetric left-anchored editorial typography integrated smoothly over a soft
 * carbon-obsidian scrim so the stealth supersonic jet dominates the right stage.
 */
export default function HeroNozzleSection({ onNavigate }) {
  return (
    <section
      id="hero"
      className="relative z-10 h-[195vh] lg:h-[210vh] pointer-events-none text-[#F3F4F6]"
    >
      <div className="sticky top-0 h-[100dvh] min-h-[600px] flex flex-col justify-between pt-20 pb-8 sm:pb-10 overflow-hidden">
        {/* Soft left-only carbon-obsidian gradient scrim matching 3D hangar atmosphere */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(180deg,rgba(7,8,10,0.8)_0%,rgba(7,8,10,0.42)_44%,rgba(7,8,10,0.1)_76%,rgba(7,8,10,0.72)_100%)] lg:bg-[linear-gradient(90deg,rgba(7,8,10,0.88)_0%,rgba(7,8,10,0.6)_30%,rgba(7,8,10,0.14)_52%,transparent_70%)]"
        />

        {/* Left-Anchored Keynote Typography */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-4 sm:mt-8 lg:my-auto">
          <div className="max-w-lg pointer-events-auto">
            <h1 className="font-display font-bold tracking-[-0.035em] text-[clamp(2.35rem,5vw,4.15rem)] leading-[1.03] text-[#F3F4F6]">
              {PROFILE.name}
            </h1>

            <p className="mt-4 text-lg sm:text-[1.25rem] font-medium text-[#C7CCD4] leading-[1.42] max-w-[40ch]">
              {PROFILE.storyTitle}
            </p>

            <p className="mt-3 text-base text-[#8C939F] leading-[1.6] max-w-[46ch]">
              {PROFILE.headline}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={PROFILE.resumePdfPath}
                download="Venkateswarlu_Tanneru_Resume.pdf"
                className="btn-press btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[6px] text-sm font-medium"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Download Resume PDF</span>
              </a>

              <a
                href={PROFILE.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-press btn-secondary inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[6px] text-sm font-medium"
              >
                <span>GitHub</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>

              <a
                href={PROFILE.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-press btn-secondary inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[6px] text-sm font-medium"
              >
                <span>LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Quiet Cue */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <span className="tabular-data text-[13px] text-[#8C939F]">
            Austin, TX · Scroll to launch through the pipeline
          </span>

          <button
            type="button"
            onClick={() => onNavigate('experience')}
            className="btn-press hover-nudge-down pointer-events-auto inline-flex items-center gap-2 min-h-[44px] text-sm font-medium text-[#C7CCD4] hover:text-[#F3F4F6] cursor-pointer"
          >
            <span>Experience</span>
            <ArrowDown className="w-4 h-4 nudge-icon" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}

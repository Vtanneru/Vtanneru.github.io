import { Download, Github, Linkedin, RotateCcw } from 'lucide-react'
import { EDUCATION, PROFILE } from '../data/resumeData'

/**
 * Act V — Origin: Education, Connect & "Replay Flight" CTA.
 */
export default function FooterSection({ onNavigate }) {
  return (
    <footer
      id="education"
      className="relative z-10 text-[#F3F4F6] border-t border-[#D8DEE8]/[0.11] bg-[#07080A]/96 pointer-events-auto"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pb-14 border-b border-[#D8DEE8]/[0.11]">
          <div className="lg:col-span-7">
            <h2 className="font-display text-[clamp(1.65rem,2.6vw,2.15rem)] font-semibold tracking-[-0.025em] text-[#F3F4F6]">
              Education
            </h2>

            <div className="mt-6 divide-y divide-[#D8DEE8]/[0.09] border-t border-b border-[#D8DEE8]/[0.11]">
              {EDUCATION.map((edu) => (
                <div
                  key={edu.degree}
                  className="py-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5"
                >
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#F3F4F6] leading-snug">
                      {edu.degree}
                    </h3>
                    <p className="mt-1 text-base text-[#C7CCD4]">
                      {edu.school} · {edu.location}
                    </p>
                  </div>
                  <span className="tabular-data text-[13px] text-[#8C939F] shrink-0">
                    {edu.period}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div>
              <h2 className="font-display text-[clamp(1.65rem,2.6vw,2.15rem)] font-semibold tracking-[-0.025em] text-[#F3F4F6]">
                Connect
              </h2>
              <p className="mt-3 text-base text-[#C7CCD4] leading-[1.6] max-w-[46ch]">
                {PROFILE.name} — {PROFILE.headline}.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={PROFILE.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-press btn-secondary inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[6px] text-sm font-medium"
                >
                  <Github className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>github.com/Vtanneru</span>
                </a>

                <a
                  href={PROFILE.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-press btn-secondary inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[6px] text-sm font-medium"
                >
                  <Linkedin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>linkedin.com/in/venkytanneru</span>
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-6 border-t border-[#D8DEE8]/[0.11]">
              <a
                href={PROFILE.resumePdfPath}
                download="Venkateswarlu_Tanneru_Resume.pdf"
                className="btn-press btn-primary inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[6px] text-sm font-medium"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Download Resume PDF</span>
              </a>

              <button
                type="button"
                onClick={() => onNavigate('hero')}
                className="btn-press btn-secondary hover-nudge-rotate inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[6px] text-sm font-medium cursor-pointer"
              >
                <RotateCcw
                  className="w-4 h-4 shrink-0 nudge-icon"
                  aria-hidden="true"
                />
                <span>Replay Flight</span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-[#8C939F]">
          <span>
            © {new Date().getFullYear()} {PROFILE.name}. {PROFILE.storyTitle}.
          </span>
          <span>{PROFILE.location}</span>
        </div>
      </div>
    </footer>
  )
}

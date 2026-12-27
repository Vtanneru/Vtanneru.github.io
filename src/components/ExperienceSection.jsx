import { EXPERIENCE } from '../data/resumeData'

/**
 * Act II — Flight Through the Pressurized Brushed-Steel Pipeline (26%–54% scroll).
 * Asymmetric left-column reading zone leaving the center and right viewport open
 * to watch the jet skim through the enclosed steel tunnel over rushing dark coolant.
 */
export default function ExperienceSection() {
  return (
    <section
      id="experience"
      className="relative z-10 text-[#F3F4F6] pointer-events-none"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[linear-gradient(90deg,rgba(7,8,10,0.86)_0%,rgba(7,8,10,0.52)_34%,rgba(7,8,10,0.06)_58%,transparent_76%)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-36 pb-14 sm:pb-20">
        <div className="max-w-lg pb-14 sm:pb-20 pointer-events-auto">
          <h2 className="font-display text-[clamp(1.95rem,3.4vw,2.8rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#F3F4F6]">
            Experience
          </h2>
          <p className="mt-3 text-base text-[#C7CCD4] leading-[1.62] max-w-[46ch]">
            Production multi-cloud microservices, InfiniBand HPC AI cluster
            fabrics, and automated network engineering.
          </p>
        </div>

        <div className="max-w-[530px] space-y-12 sm:space-y-16 lg:space-y-24 pointer-events-auto">
          {EXPERIENCE.map((exp, index) => (
            <article
              key={exp.id}
              className="graphite-panel graphite-panel-interactive rounded-[10px] p-6 sm:p-8"
            >
              <div className="flex items-baseline justify-between gap-3 pb-4 border-b border-[#D8DEE8]/[0.11]">
                <span className="tabular-data text-[13px] text-[#8C939F]">
                  {exp.period}
                </span>
                <span className="tabular-data text-xs text-[#8C939F]">
                  {exp.location}
                </span>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">
                    {exp.company}
                  </h3>
                  {index === 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full tabular-data text-xs font-medium bg-[#7AA2D4]/[0.12] border border-[#A3C1E8]/28 text-[#A3C1E8]">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#A3C1E8]"
                      />
                      Current
                    </span>
                  )}
                </div>

                {exp.companyNote && (
                  <p className="mt-1 text-sm text-[#8C939F]">
                    {exp.companyNote}
                  </p>
                )}

                <p className="mt-2.5 text-[15px] font-medium text-[#A3C1E8] leading-snug">
                  {exp.role}
                </p>
              </div>

              <p className="mt-4 text-base text-[#F3F4F6] leading-[1.62]">
                {exp.summary}
              </p>

              <ul className="mt-4 space-y-2.5">
                {exp.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[15px] text-[#C7CCD4] leading-[1.6]"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#7AA2D4] shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 pt-5 border-t border-[#D8DEE8]/[0.11] flex flex-wrap gap-2">
                {exp.tags.map((tag) => (
                  <span
                    key={tag}
                    className="spec-chip px-2.5 py-1 rounded-[5px] text-xs font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

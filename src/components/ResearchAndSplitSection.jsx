import { ArrowUpRight, ExternalLink } from 'lucide-react'
import { HONORS, PROJECTS, PUBLICATIONS } from '../data/resumeData'

/**
 * Act III — Pipeline Exhaust Landing on 7 Linked NVLink / InfiniBand GPUs (54%–78% scroll)
 * Act IV — Architecture & Credentials (Projects & Honors, 78%–92% scroll)
 */
export default function ResearchAndSplitSection({
  activePubIndex,
  hoveredPubIndex,
  onHoverPubIndex,
  onSelectPubIndex,
}) {
  const displayIndex =
    hoveredPubIndex !== null ? hoveredPubIndex : activePubIndex
  const currentPub = PUBLICATIONS[displayIndex] || PUBLICATIONS[0]

  return (
    <div className="relative z-10 text-[#F3F4F6] pointer-events-none">
      {/* =================================================================== */}
      {/* ACT III: RESEARCH — 7 PUBLICATIONS LINKED TO 3D NVLINK/IB GPU ARRAY */}
      {/* =================================================================== */}
      <section
        id="research"
        className="relative pt-14 sm:pt-20 pb-28 sm:pb-36 px-4 sm:px-6 lg:px-8"
      >
        {/* Soft double-feathered scrim — vanishes cleanly into the pipeline spillway above and GPU vault below */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-60 pointer-events-none bg-[linear-gradient(180deg,transparent_0%,rgba(7,8,10,0.44)_28%,rgba(7,8,10,0.22)_68%,transparent_100%)]"
        />

        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pointer-events-auto">
            <div className="max-w-xl">
              <h2 className="font-display text-[clamp(1.95rem,3.4vw,2.8rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#F3F4F6]">
                Research & Publications
              </h2>
              <p className="mt-3 text-base text-[#C7CCD4] leading-[1.62] max-w-[52ch]">
                Hover or select any publication—or click a 3D GPU module above—to
                focus the camera onto that node and illuminate its optical
                InfiniBand links.
              </p>
            </div>

            <div className="graphite-panel self-start lg:self-end px-4 py-2.5 rounded-[6px] text-sm flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-[#A3C1E8]"
              />
              <span className="text-[#8C939F]">Focused GPU</span>
              <span className="tabular-data text-[#F3F4F6] font-semibold">
                {currentPub.code}
              </span>
            </div>
          </div>

          {/* Open 3D Interactive GPU Cluster Viewport */}
          <div className="h-[220px] sm:h-[290px] lg:h-[340px] flex items-end justify-between pb-5 pointer-events-none">
            <span className="tabular-data text-xs text-[#C7CCD4] bg-[#07080A]/88 px-3 py-1.5 rounded-[6px] border border-[#D8DEE8]/[0.14]">
              7 Interactive 3D GPU Modules · Click any module or paper below
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pointer-events-auto">
            {/* Desktop Featured Publication Inspector */}
            <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
              <div className="graphite-panel rounded-[10px] p-7 sm:p-8">
                <div key={currentPub.id} className="inspector-swap">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#D8DEE8]/[0.11]">
                    <span className="inline-flex items-center gap-2 tabular-data text-[13px] font-semibold text-[#A3C1E8]">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#A3C1E8]"
                      />
                      {currentPub.code}
                    </span>
                    <span className="text-sm text-[#8C939F]">
                      {currentPub.domain}
                    </span>
                  </div>

                  <p className="mt-5 text-sm text-[#8C939F]">
                    <span className="font-medium text-[#F3F4F6]">
                      {currentPub.venue}
                    </span>{' '}
                    · {currentPub.venueMeta}
                  </p>

                  <h3 className="mt-2.5 font-display text-[1.35rem] font-semibold leading-[1.32] tracking-[-0.015em] text-[#F3F4F6]">
                    {currentPub.title}
                  </h3>

                  <p className="mt-4 text-base text-[#C7CCD4] leading-[1.64] max-w-[50ch]">
                    {currentPub.focus}
                  </p>

                  {currentPub.doi ? (
                    <div className="mt-6 pt-5 border-t border-[#D8DEE8]/[0.11] flex flex-wrap items-center justify-between gap-3">
                      <span className="tabular-data text-[13px] text-[#8C939F] break-all">
                        DOI {currentPub.doi}
                      </span>
                      {currentPub.url && (
                        <a
                          href={currentPub.url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-press btn-primary inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[6px] text-sm font-medium"
                        >
                          <span>Read on IEEE Xplore</span>
                          <ExternalLink
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 pt-5 border-t border-[#D8DEE8]/[0.11] text-sm text-[#8C939F]">
                      {currentPub.venue} · {currentPub.venueMeta}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 7-Publication Hairline Ledger */}
            <div className="lg:col-span-7">
              <div className="graphite-panel rounded-[10px] overflow-hidden">
                <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#D8DEE8]/[0.11]">
                  <span className="text-base font-semibold text-[#F3F4F6]">
                    All 7 Publications
                  </span>
                  <span className="tabular-data text-[13px] text-[#8C939F]">
                    2023 – 2026
                  </span>
                </div>

                <ul className="divide-y divide-[#D8DEE8]/[0.09]">
                  {PUBLICATIONS.map((pub, idx) => {
                    const isHighlighted = displayIndex === idx
                    const isLocked = activePubIndex === idx
                    return (
                      <li
                        key={pub.id}
                        className={`row-transition ${
                          isHighlighted
                            ? 'bg-[#7AA2D4]/[0.1]'
                            : 'hover:bg-[#D8DEE8]/[0.04]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5">
                          <button
                            type="button"
                            aria-pressed={isLocked}
                            onMouseEnter={() => onHoverPubIndex(idx)}
                            onMouseLeave={() => onHoverPubIndex(null)}
                            onFocus={() => onHoverPubIndex(idx)}
                            onBlur={() => onHoverPubIndex(null)}
                            onClick={() => onSelectPubIndex(idx)}
                            className="flex-1 min-w-0 text-left py-1 cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
                              {isHighlighted && (
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full bg-[#A3C1E8] shrink-0"
                                />
                              )}
                              <span
                                className={
                                  isHighlighted
                                    ? 'font-semibold text-[#A3C1E8]'
                                    : 'font-medium text-[#C7CCD4]'
                                }
                              >
                                {pub.venue}
                              </span>
                              <span className="text-[#8C939F]">
                                {pub.venueMeta}
                              </span>
                              <span className="tabular-data text-xs text-[#8C939F]">
                                · {pub.code}
                              </span>
                            </div>
                            <p className="mt-1 text-base font-medium text-[#F3F4F6] leading-[1.45]">
                              {pub.title}
                            </p>
                          </button>

                          {pub.url && (
                            <a
                              href={pub.url}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Open ${pub.title} on IEEE Xplore`}
                              className="btn-press btn-secondary shrink-0 mt-1 inline-flex items-center justify-center w-11 h-11 rounded-[6px]"
                            >
                              <ArrowUpRight
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            </a>
                          )}
                        </div>

                        {isLocked && (
                          <div className="inspector-swap lg:hidden px-4 sm:px-6 pb-4 pt-2 border-t border-[#D8DEE8]/[0.09]">
                            <p className="text-sm text-[#C7CCD4] leading-[1.6]">
                              {pub.focus}
                            </p>
                            {pub.doi && (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                <span className="tabular-data text-xs text-[#8C939F] break-all">
                                  DOI {pub.doi}
                                </span>
                                {pub.url && (
                                  <a
                                    href={pub.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-press btn-primary inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[6px] text-sm font-medium"
                                  >
                                    <span>Read on IEEE Xplore</span>
                                    <ExternalLink
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ACT IV: ARCHITECTURE & CREDENTIALS — ANODIZED GUNMETAL SPLIT PANELS */}
      {/* =================================================================== */}
      <section
        aria-label="Projects and Honors"
        className="relative bg-[#07080A]/86 border-t border-[#D8DEE8]/[0.11] py-24 sm:py-32 px-4 sm:px-6 lg:px-8 pointer-events-auto"
      >
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-start">
            <div
              id="projects"
              className="scroll-mt-24 graphite-panel rounded-[10px] p-6 sm:p-8 lg:p-10"
            >
              <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-[#D8DEE8]/[0.11]">
                <h2 className="font-display text-[clamp(1.5rem,2.05vw,1.9rem)] font-semibold tracking-[-0.025em] text-[#F3F4F6]">
                  Projects
                </h2>
                <span className="tabular-data text-[13px] text-[#8C939F]">
                  {PROJECTS.length} works
                </span>
              </div>

              <div className="divide-y divide-[#D8DEE8]/[0.09]">
                {PROJECTS.map((proj) => (
                  <article key={proj.id} className="py-7 first:pt-6 last:pb-0">
                    <h3 className="font-display text-lg sm:text-[1.2rem] font-semibold text-[#F3F4F6] leading-[1.3]">
                      {proj.title}
                    </h3>

                    {proj.subtitle && (
                      <p className="mt-1 text-sm text-[#8C939F]">
                        {proj.subtitle}
                      </p>
                    )}

                    <p className="mt-2.5 text-base text-[#C7CCD4] leading-[1.62] max-w-[54ch]">
                      {proj.description}
                    </p>

                    {proj.url && (
                      <a
                        href={proj.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex items-center gap-2 min-h-[44px] tabular-data text-[13px] font-medium text-[#A3C1E8] hover:text-[#F3F4F6] hover:underline underline-offset-4 break-all link-transition"
                      >
                        <span>{proj.repoLabel}</span>
                        <ExternalLink
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {proj.tags.map((tag) => (
                        <span
                          key={tag}
                          className="spec-chip px-2.5 py-0.5 rounded-[4px] text-xs font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div
              id="honors"
              className="scroll-mt-24 graphite-panel rounded-[10px] p-6 sm:p-8 lg:p-10"
            >
              <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-[#D8DEE8]/[0.11]">
                <h2 className="font-display text-[clamp(1.5rem,2.05vw,1.9rem)] font-semibold tracking-[-0.025em] text-[#F3F4F6]">
                  Honors, Leadership & Certifications
                </h2>
              </div>

              <div className="divide-y divide-[#D8DEE8]/[0.09]">
                {HONORS.map((item) => (
                  <div key={item.id} className="py-6 first:pt-6 last:pb-0">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                      <h3 className="font-display text-lg font-semibold text-[#F3F4F6] leading-[1.35]">
                        {item.title}
                      </h3>
                      <span className="tabular-data text-[13px] text-[#8C939F] shrink-0">
                        {item.date}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2 text-base text-[#C7CCD4]">
                      <span>{item.org}</span>
                      <span className="text-xs font-medium text-[#A3C1E8]">
                        {item.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

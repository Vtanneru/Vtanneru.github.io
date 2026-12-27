const CHAPTERS = [
  { id: 'hero', code: '01', label: 'Takeoff' },
  { id: 'experience', code: '02', label: 'Pipeline' },
  { id: 'research', code: '03', label: 'GPU Fabric' },
  { id: 'projects', code: '04', label: 'Work' },
  { id: 'education', code: '05', label: 'Origin' },
]

export default function StoryChapterRail({ activeSection, onNavigate }) {
  const mappedActive = activeSection === 'honors' ? 'projects' : activeSection

  return (
    <aside
      aria-label="5-act flight chapters"
      className="hidden 2xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col gap-2 pointer-events-auto"
    >
      {CHAPTERS.map((ch) => {
        const isActive = mappedActive === ch.id
        return (
          <button
            key={ch.id}
            type="button"
            onClick={() => onNavigate(ch.id)}
            aria-current={isActive ? 'location' : undefined}
            className="group flex items-center justify-end gap-2.5 min-h-[36px] cursor-pointer"
          >
            <span
              className={`chapter-label tabular-data text-[11px] font-medium px-2 py-0.5 rounded-[4px] bg-[#0E1116]/94 border border-[#D8DEE8]/[0.14] ${
                isActive
                  ? 'text-[#F3F4F6] opacity-100'
                  : 'text-[#8C939F] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {ch.code} {ch.label}
            </span>
            <span
              className={`chapter-bar block w-6 h-[2px] ${
                isActive
                  ? 'bg-[#A3C1E8]'
                  : 'bg-[#3A404D] group-hover:bg-[#C7CCD4]'
              }`}
              style={{ transform: `scaleX(${isActive ? 1 : 0.45})` }}
            />
          </button>
        )
      })}
    </aside>
  )
}

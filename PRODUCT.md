# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Engineering hiring managers, staff/principal infrastructure interviewers, and technical recruiters evaluating Venkateswarlu Tanneru for Cloud Infrastructure, Distributed Systems, and HPC/AI Systems engineering roles.
- **Secondary:** Academic peers, IEEE-HKN colleagues, and research collaborators reviewing peer-reviewed publications in Kubernetes LLM inference recovery, Cloud-HPC scheduling, and exascale interconnects.

## Product Purpose

Present Venkateswarlu Tanneru's career trajectory—from supersonic aerodynamics (Converging-Diverging nozzles and CFD) to Cloud Infrastructure at Apple and HPC InfiniBand AI clusters at Microsoft—as a single-page interactive scrollytelling resume. Success means a visitor grasps his role, engineering depth, and proof points within seconds, experiences the continuous visual narrative without text legibility friction, and can immediately download his PDF resume or inspect any role, publication, project, or credential.

## Positioning

A continuous, scroll-driven 5-chapter visual narrative ("From Supersonic Nozzles to Exascale Clusters") that physically connects his aerospace engineering origin (CD nozzle ignition & supersonic jet takeoff) through pressurized cooling pipelines (production cloud & HPC infrastructure) directly into interconnected spinning NVLink/InfiniBand GPUs (peer-reviewed exascale AI research)—built with lightweight 60fps HTML5 Canvas, GSAP ScrollTrigger, and Lenis rather than generic static resume templates or heavy 3D bundles.

## Operating Context

- Hosted on GitHub Pages at `https://vtanneru.github.io/` via automated GitHub Actions deployment (`.github/workflows/deploy.yml`).
- Viewed across desktop monitors (`1440px`), laptops (`1280px`), tablets (`768px`), and phones (`390px`), often in quick 60–90 second recruiter scans or deeper technical reviews.
- Companion downloadable artifact: `public/Venkateswarlu_Tanneru_Resume.pdf`.

## Capabilities and Constraints

- **Stack:** Vite 6, React 19, Tailwind CSS v4, GSAP (`ScrollTrigger`), Lenis smooth scrolling, Lucide React icons.
- **5-Chapter Visual Story (preserved):**
  1. CD nozzle ignition, supersonic jet takeoff, and flight into a pressurized pipeline intake (`#hero`).
  2. Animated pressurized water pipeline flowing behind horizontal Experience cards (`#experience`: Apple, Microsoft Contract via LTIMindtree, UF Innovate).
  3. Pipeline exhaust diffuser pouring coolant onto an interconnected grid of spinning NVLink/InfiniBand GPUs with direct click/hover inspection mapped to 7 peer-reviewed publications (`#research`).
  4. Split-screen Projects & Honors/Certifications sheets gliding over the live linked GPU mesh (`#projects`, `#honors`).
  5. Education and direct GitHub/LinkedIn/Resume links over the converging horizon (`#education`).
- **Factual Integrity:** All employer names, dates, locations, 7 publication titles/venues/DOIs, 4 projects/GitHub URLs, 5 honors/certifications, and 2 degrees are factual and must remain intact without fabricated metrics.
- **Responsive & Motion:** Must degrade gracefully to clean vertical stacking on `< 1024px` without cramped HUD elements and honor `prefers-reduced-motion`.

## Brand Commitments

- **Identity:** Venkateswarlu Tanneru — Software Engineer, Cloud Infrastructure @ Apple | HPC & AI Systems.
- **Title:** "From Supersonic Nozzles to Exascale Clusters".
- **Voice:** Direct, technical, understated engineering authority—zero marketing hype, zero generic cyber/neon AI tropes.

## Evidence on Hand

- Resume data source: `src/data/resumeData.js` (Experience, 7 Publications including IEEE Access DOI `10.1109/ACCESS.2026.3765067` / `https://ieeexplore.ieee.org/document/11854499`, 4 Projects with GitHub URLs, 5 Honors/Certifications, 2 Education records).
- Downloadable PDF: `public/Venkateswarlu_Tanneru_Resume.pdf` (generated via `scripts/generate-resume-pdf.mjs`).
- Prior iterations preserved in `archive/` (`v1-nozzle-exascale`, `v2-pipelines`, `v3-cinematic-conduits`, `v4-flight-pipeline-gpu`).

## Product Principles

1. **The story serves comprehension:** Every chapter animation reinforces the real career transition from aerospace fluid mechanics to cloud and HPC infrastructure, never obscuring readable resume facts.
2. **Instant scannability:** A recruiter must find name, current role, Resume PDF download, Experience, Publications, Projects, Honors, and Education immediately on desktop and phone.
3. **Hardware authenticity over spectacle:** Materials, light, and color come from aerospace metal, pressurized water, dark anodized server silicon, and ceramic paper—never generic neon glassmorphism.
4. **60fps lightweight engineering:** Pure Canvas 2D + SVG + CSS transforms with graceful mobile vertical flow and reduced-motion respect.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 for body text, ≥ 3:1 for large display text) across all light alabaster, dark anodized, and matte ceramic surfaces over the live canvas.
- Keyboard-accessible navigation, publication selection, external links, visible focus rings, and ≥ 44px touch targets on mobile.
- Full `prefers-reduced-motion` support disabling Lenis inertia and CSS transitions cleanly.

import fs from 'node:fs'
import path from 'node:path'

// Minimal pure-JS PDF 1.4 generator (US Letter 612x792pt, built-in Type1 Helvetica fonts)
function escapePdfText(str) {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/–/g, '-')
    .replace(/—/g, '|')
    .replace(/[“”]/g, '"')
    .replace(/[’‘]/g, "'")
}

function wrapText(text, maxChars) {
  const words = text.split(' ')
  const lines = []
  let current = ''
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current)
      current = word
    } else {
      current = current ? `${current} ${word}` : word
    }
  }
  if (current) lines.push(current)
  return lines
}

function buildResumePdf() {
  const ops = []
  const marginX = 46
  const pageW = 612
  let y = 754

  const addLine = (text, opts = {}) => {
    const { font = 'F1', size = 9.5, x = marginX, color = '0.07 0.09 0.13', dy = 12.5 } = opts
    ops.push(`BT /${font} ${size} Tf ${color} rg ${x} ${y.toFixed(1)} Td (${escapePdfText(text)}) Tj ET`)
    y -= dy
  }

  const addRule = (gapAfter = 10) => {
    ops.push(`0.82 0.85 0.90 RG 0.7 w ${marginX} ${(y + 4).toFixed(1)} m ${pageW - marginX} ${(y + 4).toFixed(1)} l S`)
    y -= gapAfter
  }

  const addSectionHeader = (title) => {
    y -= 4
    addLine(title.toUpperCase(), { font: 'F2', size: 10, color: '0.14 0.39 0.92', dy: 11 })
    addRule(8)
  }

  // Header
  addLine('VENKATESWARLU TANNERU', { font: 'F2', size: 18, dy: 17 })
  addLine('Software Engineer, Cloud Infrastructure @ Apple | HPC & AI Systems', {
    font: 'F1',
    size: 10.5,
    color: '0.24 0.29 0.38',
    dy: 13,
  })
  addLine('Austin, TX  |  github.com/Vtanneru  |  linkedin.com/in/venkytanneru', {
    font: 'F1',
    size: 8.8,
    color: '0.35 0.40 0.48',
    dy: 12,
  })
  addRule(8)

  // Experience
  addSectionHeader('Experience')
  const exps = [
    [
      'Apple — Software Engineer - Cloud Infrastructure',
      'Jan 2025 - Present | Austin, TX',
      'Multi-cloud microservices & infrastructure across AWS, Ali Cloud, and GCP.',
    ],
    [
      'Microsoft (Contract via LTIMindtree) — Software Engineer - HPC AI Infrastructure',
      'Jul 2023 - Jan 2025 | Remote',
      'Optimized InfiniBand HPC clusters and built real-time visualization platforms using Go, Python, and Kubernetes.',
    ],
    [
      'UF Innovate — Software Engineer - Cloud Infrastructure',
      'Mar 2022 - Mar 2023 | Gainesville, FL',
      'Cloud and network infrastructure engineering.',
    ],
  ]
  for (const [title, meta, desc] of exps) {
    addLine(title, { font: 'F2', size: 9.6, dy: 11 })
    addLine(meta, { font: 'F1', size: 8.4, color: '0.38 0.43 0.52', dy: 11 })
    const descLines = wrapText(desc, 96)
    descLines.forEach((ln, i) => {
      addLine(i === 0 ? `- ${ln}` : `  ${ln}`, {
        font: 'F1',
        size: 8.8,
        x: marginX + 8,
        dy: 11,
      })
    })
    y -= 3
  }

  // Publications
  addSectionHeader('Selected Publications')
  const pubs = [
    'IEEE Access (Early Access, Dec 2026): "Inference Recovery Semantics for Kubernetes-Hosted LLMs: Functional Readiness, State Persistence, and Accelerator Recovery" (DOI: 10.1109/ACCESS.2026.3765067)',
    'Springer LNNS Vol. 2358 (ICICCS 2026, Ch. 44): "CommAware: Communication-Aware Job Placement for Multi-Tenant Cloud-HPC Clusters"',
    'Springer LNNS Vol. 2333 (ICCCN 2026, Ch. 42): "GradeNet: Intelligent Network Slicing for Multi-Tenant HPC Clusters"',
    'JETNR (Mar 2026): "HPIDF: A Hybrid SDAE-Random Forest for Exascale Interconnect Prognostics"',
    'TechRxiv (Feb 2026): "Exascale-Ready Scientific Foundation Models via Multi-Dimensional Hybrid Parallelism and Topology-Aware Scheduling"',
    'TechRxiv (Feb 2026): "SAIH: A Scalable Evaluation Methodology for Understanding AI Performance Trends on HPC Systems"',
    'IJSRST (Jun 2023): "Elixir: Train a Large Language Model on a Small GPU Cluster"',
  ]
  for (const pub of pubs) {
    const lines = wrapText(pub, 98)
    lines.forEach((ln, i) => {
      addLine(i === 0 ? `- ${ln}` : `  ${ln}`, {
        font: 'F1',
        size: 8.3,
        x: marginX + 4,
        dy: 10.4,
      })
    })
    y -= 1.5
  }

  // Projects
  addSectionHeader('Projects')
  const projects = [
    'Identity Verification System Using Blockchain — github.com/Vtanneru/Identity-Verification-system',
    'IoT Authentication Using Blockchain — github.com/Vtanneru/Iot_Auth_Blockchain',
    'Neural Networks CNN/RNN S&P 500 Prediction — github.com/Vtanneru/CAP6615-Neural-Networks',
    'Experimental Evaluation of High-Speed Jet Flow (CD Nozzles & CFD, Hindustan University)',
  ]
  for (const proj of projects) {
    addLine(`- ${proj}`, { font: 'F1', size: 8.6, x: marginX + 4, dy: 11 })
  }

  // Honors & Certifications
  addSectionHeader('Honors, Leadership & Certifications')
  const honors = [
    'IEEE-Eta Kappa Nu (IEEE-HKN) Professional Member (Eta Chapter, Dec 2026)',
    'IEEE-HKN Research Mentor (2026 Innovating the Future Papers Conference)',
    'AWS Certified DevOps Engineer - Professional',
    'Self-Driving Cars Specialization (University of Toronto / CARLA)',
    'Achievement Award Scholarship (UF Herbert Wertheim College of Engineering, Jun 2021)',
  ]
  for (const h of honors) {
    addLine(`- ${h}`, { font: 'F1', size: 8.6, x: marginX + 4, dy: 11 })
  }

  // Education
  addSectionHeader('Education')
  addLine('M.S. Computer Science — University of Florida (2021 - 2023)', {
    font: 'F2',
    size: 9,
    dy: 11.5,
  })
  addLine('B.E. Aerospace, Aeronautical & Astronautical Engineering — Hindustan University', {
    font: 'F2',
    size: 9,
    dy: 11.5,
  })

  const streamContent = ops.join('\n')
  const streamBytes = Buffer.byteLength(streamContent, 'utf8')

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream\nendobj`,
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'))
    pdf += `${obj}\n`
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8')
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  return Buffer.from(pdf, 'utf8')
}

const outPath = path.resolve('public/Venkateswarlu_Tanneru_Resume.pdf')
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, buildResumePdf())
console.log('Generated resume PDF at:', outPath)

export const PROFILE = {
  name: 'Venkateswarlu Tanneru',
  shortName: 'V. Tanneru',
  storyTitle: 'From Supersonic Nozzles to Exascale Clusters',
  headline: 'Software Engineer, Cloud Infrastructure @ Apple | HPC & AI Systems',
  location: 'Austin, TX',
  githubUrl: 'https://github.com/Vtanneru',
  linkedinUrl: 'https://www.linkedin.com/in/venkytanneru/',
  resumePdfPath: '/Venkateswarlu_Tanneru_Resume.pdf',
}

export const EXPERIENCE = [
  {
    id: 'apple',
    company: 'Apple',
    role: 'Software Engineer - Cloud Infrastructure',
    period: 'Jan 2025 – Present',
    location: 'Austin, TX',
    summary:
      'Multi-cloud microservices & infrastructure across AWS, Ali Cloud, and GCP.',
    highlights: [
      'Architecting resilient multi-cloud microservices spanning AWS, Alibaba Cloud, and Google Cloud Platform.',
      'Designing cloud-native control planes, automated deployment pipelines, and high-availability container infrastructure.',
    ],
    tags: ['AWS', 'Ali Cloud', 'GCP', 'Microservices', 'Kubernetes', 'Cloud Infra'],
    chassisMode: 'MULTI-CLOUD MESH',
    pods: ['AWS-USW', 'ALI-CNE', 'GCP-USC', 'K8S-CP', 'SVC-MESH', 'EDGE-GW'],
  },
  {
    id: 'microsoft',
    company: 'Microsoft',
    companyNote: 'Contract via LTIMindtree',
    role: 'Software Engineer - HPC AI Infrastructure',
    period: 'Jul 2023 – Jan 2025',
    location: 'Remote',
    summary:
      'Optimized InfiniBand HPC clusters and built real-time visualization platforms using Go, Python, and Kubernetes.',
    highlights: [
      'Tuned high-throughput InfiniBand HPC cluster fabrics and RDMA interconnects for large-scale AI training workloads.',
      'Engineered real-time cluster telemetry and visualization platforms powered by Go, Python, and Kubernetes.',
    ],
    tags: ['InfiniBand', 'HPC / AI', 'Go', 'Python', 'Kubernetes', 'RDMA'],
    chassisMode: 'INFINIBAND HPC FABRIC',
    pods: ['IB-NDR', 'RDMA-01', 'GO-API', 'PY-TELEM', 'K8S-HPC', 'VIZ-RT'],
  },
  {
    id: 'uf-innovate',
    company: 'UF Innovate',
    role: 'Software Engineer - Cloud Infrastructure',
    period: 'Mar 2022 – Mar 2023',
    location: 'Gainesville, FL',
    summary: 'Cloud and network infrastructure engineering.',
    highlights: [
      'Built and operated scalable cloud environments and secure network infrastructure for innovation initiatives.',
      'Automated provisioning, network topology configuration, and operational reliability workflows.',
    ],
    tags: ['Cloud Infrastructure', 'Networking', 'Automation', 'Linux', 'Systems'],
    chassisMode: 'CLOUD & NET CORE',
    pods: ['NET-SW0', 'VPC-RT', 'DNS-CORE', 'SEC-FW', 'INFRA-0', 'OPS-MON'],
  },
]

export const PUBLICATIONS = [
  {
    id: 'pub-ieee-access',
    code: 'IEEE-LLM',
    venue: 'IEEE Access',
    venueMeta: 'Early Access, Dec 2026',
    title:
      'Inference Recovery Semantics for Kubernetes-Hosted LLMs: Functional Readiness, State Persistence, and Accelerator Recovery',
    focus:
      'Defines functional readiness, state persistence, and GPU accelerator recovery semantics for resilient LLM inference workloads orchestrated on Kubernetes.',
    doi: '10.1109/ACCESS.2026.3765067',
    url: 'https://ieeexplore.ieee.org/document/11854499',
    domain: 'Kubernetes & LLM Systems',
  },
  {
    id: 'pub-commaware',
    code: 'COMMAWARE',
    venue: 'Springer LNNS Vol. 2358',
    venueMeta: 'ICICCS 2026, Ch. 44',
    title:
      'CommAware: Communication-Aware Job Placement for Multi-Tenant Cloud-HPC Clusters',
    focus:
      'Communication-aware scheduling and job placement strategy designed to reduce interconnect contention across shared multi-tenant Cloud-HPC clusters.',
    domain: 'Cloud-HPC Scheduling',
  },
  {
    id: 'pub-gradenet',
    code: 'GRADENET',
    venue: 'Springer LNNS Vol. 2333',
    venueMeta: 'ICCCN 2026, Ch. 42',
    title:
      'GradeNet: Intelligent Network Slicing for Multi-Tenant HPC Clusters',
    focus:
      'Intelligent network slicing architecture isolating high-bandwidth interconnect traffic across concurrent multi-tenant HPC workloads.',
    domain: 'HPC Network Slicing',
  },
  {
    id: 'pub-hpidf',
    code: 'HPIDF',
    venue: 'JETNR',
    venueMeta: 'Mar 2026',
    title:
      'HPIDF: A Hybrid SDAE–Random Forest for Exascale Interconnect Prognostics',
    focus:
      'Hybrid stacked denoising autoencoder and Random Forest model targeting proactive interconnect fault prognostics in exascale clusters.',
    domain: 'Exascale Interconnect AI',
  },
  {
    id: 'pub-scifm',
    code: 'SCIFM-EXA',
    venue: 'TechRxiv',
    venueMeta: 'Feb 2026',
    title:
      'Exascale-Ready Scientific Foundation Models via Multi-Dimensional Hybrid Parallelism and Topology-Aware Scheduling',
    focus:
      'Combines multi-dimensional hybrid parallelism with topology-aware scheduling to scale scientific foundation models on exascale architectures.',
    domain: 'Hybrid Parallelism',
  },
  {
    id: 'pub-saih',
    code: 'SAIH-HPC',
    venue: 'TechRxiv',
    venueMeta: 'Feb 2026',
    title:
      'SAIH: A Scalable Evaluation Methodology for Understanding AI Performance Trends on HPC Systems',
    focus:
      'Scalable benchmarking methodology for characterizing AI training and inference performance trends across high-performance computing systems.',
    domain: 'AI Benchmarking on HPC',
  },
  {
    id: 'pub-elixir',
    code: 'ELIXIR-GPU',
    venue: 'IJSRST',
    venueMeta: 'Jun 2023',
    title: 'Elixir: Train a Large Language Model on a Small GPU Cluster',
    focus:
      'Distributed training approach enabling large language model training on resource-constrained, small-scale GPU clusters.',
    domain: 'Distributed LLM Training',
  },
]

export const PROJECTS = [
  {
    id: 'proj-id-blockchain',
    title: 'Identity Verification System Using Blockchain',
    url: 'https://github.com/Vtanneru/Identity-Verification-system',
    repoLabel: 'github.com/Vtanneru/Identity-Verification-system',
    description:
      'Decentralized identity verification workflow leveraging immutable blockchain ledgers for tamper-resistant credential validation.',
    tags: ['Blockchain', 'Smart Contracts', 'Security'],
  },
  {
    id: 'proj-iot-auth',
    title: 'IoT Authentication Using Blockchain',
    url: 'https://github.com/Vtanneru/Iot_Auth_Blockchain',
    repoLabel: 'github.com/Vtanneru/Iot_Auth_Blockchain',
    description:
      'Cryptographic device authentication architecture securing edge IoT nodes via decentralized consensus and trustless verification.',
    tags: ['IoT', 'Blockchain', 'Edge Security'],
  },
  {
    id: 'proj-cnn-rnn',
    title: 'Neural Networks CNN/RNN S&P 500 Prediction',
    url: 'https://github.com/Vtanneru/CAP6615-Neural-Networks',
    repoLabel: 'github.com/Vtanneru/CAP6615-Neural-Networks',
    description:
      'Comparative sequence modeling study applying Convolutional and Recurrent Neural Networks to financial time-series forecasting.',
    tags: ['CNN / RNN', 'Python', 'Time Series'],
  },
  {
    id: 'proj-cd-nozzle',
    title: 'Experimental Evaluation of High-Speed Jet Flow',
    subtitle: 'CD Nozzles & CFD · Hindustan University',
    description:
      'Experimental and Computational Fluid Dynamics (CFD) investigation of supersonic shock-diamond structures and expansion flow inside Converging-Diverging nozzles.',
    tags: ['CD Nozzles', 'CFD', 'Supersonic Flow'],
  },
]

export const HONORS = [
  {
    id: 'honor-hkn-member',
    title: 'IEEE-Eta Kappa Nu (IEEE-HKN) Professional Member',
    org: 'Eta Chapter',
    date: 'Dec 2026',
    type: 'Honor Society',
  },
  {
    id: 'honor-hkn-mentor',
    title: 'IEEE-HKN Research Mentor',
    org: '2026 Innovating the Future Papers Conference',
    date: '2026',
    type: 'Leadership',
  },
  {
    id: 'honor-aws-devops',
    title: 'AWS Certified DevOps Engineer – Professional',
    org: 'Amazon Web Services',
    date: 'Certified',
    type: 'Certification',
  },
  {
    id: 'honor-self-driving',
    title: 'Self-Driving Cars Specialization',
    org: 'University of Toronto / CARLA',
    date: 'Specialization',
    type: 'Certification',
  },
  {
    id: 'honor-uf-scholarship',
    title: 'Achievement Award Scholarship',
    org: 'UF Herbert Wertheim College of Engineering',
    date: 'Jun 2021',
    type: 'Scholarship',
  },
]

export const EDUCATION = [
  {
    degree: 'M.S. Computer Science',
    school: 'University of Florida',
    period: '2021 – 2023',
    location: 'Gainesville, FL',
  },
  {
    degree: 'B.E. Aerospace, Aeronautical & Astronautical Engineering',
    school: 'Hindustan University',
    period: 'Undergraduate',
    location: 'Chennai, India',
  },
]

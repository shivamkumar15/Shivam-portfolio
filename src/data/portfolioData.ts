import heroShowcaseImg from '../assets/images/hero_showcase.webp';

export type ProjectCategory = 'All' | 'Web & Product' | 'Systems & AI' | 'Tools & Apps';

export type ProjectVisualKind =
  | 'gamanchis'
  | 'kasetoo'
  | 'policy-hub'
  | 'madhukunj'
  | 'b-iris'
  | 'pocket-lb'
  | 'air-mouse'
  | 'ypomoni'
  | 'chatapp'
  | 'dranzer';

export interface PortfolioProject {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<ProjectCategory, 'All'>;
  year: string;
  role: string;
  context: string;
  stack: string;
  visual: ProjectVisualKind;
  summary: string;
  details: string[];
  repoUrl?: string;
  liveUrl?: string;
  stars?: number;
  featured?: boolean;
}

export interface ArchiveRepo {
  name: string;
  description: string;
  language: string;
  url: string;
  stars?: number;
  year: string;
}

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  location: string;
  url?: string;
  summary: string;
  highlights: string[];
  stack: string;
}

export interface EducationItem {
  institution: string;
  degree: string;
  period: string;
}

export interface CertificationItem {
  title: string;
  category: string;
}

export const PROFILE = {
  name: 'Shivam Kumar',
  shortName: 'Shivam',
  headline: 'I ship production software, from storefront to kernel.',
  roleLine: 'CTO at Gamanchis · Software engineer · Patna, India',
  lead: "I'm Shivam Kumar, CTO at Gamanchis and a Computer Engineering student. I led the rebuild of our direct-to-consumer commerce platform off Shopify using React, TypeScript, and Cloudflare Workers—cutting page load times by 40%—and I build open-source tools in Rust and Python for Linux and the terminal. I'm looking for software engineering roles where I can own hard problems end to end.",
  email: 'shivamk4025@gmail.com',
  githubUrl: 'https://github.com/shivamkumar15',
  githubHandle: 'github.com/shivamkumar15',
  linkedinUrl: 'https://www.linkedin.com/in/shivam-kumar-294b03203',
  linkedinLabel: 'linkedin.com/in/shivam-kumar-294b03203',
  resumePdfUrl: `${import.meta.env.BASE_URL}assets/aistudio/Profile__1__8f494577.pdf`,
  location: 'Patna, Bihar, India',
};

export const HERO_IMAGE = heroShowcaseImg;

export const PORTFOLIO_METRICS = [
  { value: '40%', label: 'Faster Gamanchis Load Times' },
  { value: '27', label: 'Public GitHub Repositories' },
  { value: '8+', label: 'Languages Shipped (TS to Rust)' },
  { value: '2026', label: 'CTO & B.E. Milestone Year' },
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'gamanchis',
    title: 'Gamanchis Storefront',
    subtitle: 'Custom D2C commerce platform replacing Shopify',
    category: 'Web & Product',
    year: '2026',
    role: 'Chief Technology Officer',
    context: 'Gamanchis (Live Production)',
    stack: 'React · TypeScript · Cloudflare Workers · D1 · KV',
    visual: 'gamanchis',
    featured: true,
    liveUrl: 'https://gamanchis.com/',
    repoUrl: 'https://github.com/shivamkumar15/Gamanchi',
    summary:
      'Led the complete technical transformation for Gamanchis, a D2C natural Ayurvedic soap brand—moving off Shopify to a custom edge-first storefront, serverless backend, and no-code operations console.',
    details: [
      'Rebuilt the storefront in React and TypeScript, reducing page load times by 40%',
      'Architected a serverless backend on Cloudflare Workers, D1, and KV for products, orders, and media',
      'Integrated Cashfree payments with server-side verification/webhooks plus Shiprocket tracking sync',
      'Built an intuitive admin dashboard so the team manages inventory, content, and dispatch without code',
      'Owned CI/CD, Cloudflare hosting, custom domain, SSL, and SEO prerendering end to end',
    ],
  },
  {
    id: 'kasetoo-clothing',
    title: 'Kasetoo Clothing',
    subtitle: 'Interactive 3D fashion showroom & dual-rail storefront',
    category: 'Web & Product',
    year: '2026',
    role: 'Frontend & 3D Engineer',
    context: 'K2C 3D Flagship',
    stack: 'React 19 · TypeScript · Three.js · Motion · Tailwind CSS 4',
    visual: 'kasetoo',
    featured: true,
    liveUrl: 'https://shivamkumar15.github.io/kasetoo-clothing/',
    repoUrl: 'https://github.com/shivamkumar15/kasetoo-clothing',
    summary:
      'Interactive 3D apparel flagship storefront (K2C / PERLÉ & Offcut) featuring evening wear, streetwear, and activewear on navigable clothing rails with smooth Motion transitions.',
    details: [
      'Built with React 19, Vite, TypeScript, Tailwind CSS 4, Three.js, and Motion',
      'Organizes collections across dedicated evening-wear, streetwear, and activewear sections',
      'Designed as a tactile 3D browsing experience tailored for modern D2C fashion retail',
    ],
  },
  {
    id: 'public-policy-hub',
    title: 'Public Policy Hub',
    subtitle: 'Civic issue reporting & community discussion platform',
    category: 'Web & Product',
    year: '2026',
    role: 'Full-Stack Developer',
    context: 'Featured GitHub Project',
    stack: 'React · Express · Firebase · Supabase · PostgreSQL',
    visual: 'policy-hub',
    featured: true,
    stars: 1,
    repoUrl: 'https://github.com/shivamkumar15/PublicPolicyHub',
    summary:
      'A full-stack civic engagement platform where citizens report local issues, share policy updates, follow communities, bookmark threads, and discuss solutions together.',
    details: [
      'React frontend paired with an Express REST API for posts, follows, notifications, and messaging',
      'Integrates Firebase Auth for user authentication alongside Supabase persistence and storage',
      'Built for structured community dialogue around local policy and public accountability',
    ],
  },
  {
    id: 'madhukunj',
    title: 'Madhukunj',
    subtitle: '3D incense & fragrance gallery storefront',
    category: 'Web & Product',
    year: '2026',
    role: 'Frontend & 3D Engineer',
    context: 'Shri Balaji Incense Industries',
    stack: 'React 19 · TypeScript · Three.js · Motion · Tailwind CSS 4',
    visual: 'madhukunj',
    featured: true,
    liveUrl: 'https://shivamkumar15.github.io/madhukunj/',
    repoUrl: 'https://github.com/shivamkumar15/madhukunj',
    summary:
      'Interactive 3D gallery storefront for Madhukunj showcasing 100+ incense sticks, dhoop, and gift combos from Shri Balaji Incense Industries.',
    details: [
      'Built with React 19, TypeScript, Three.js 0.160, Motion, and Tailwind CSS 4',
      'Presents incense sticks, dhoop, and gift combo collections inside an interactive 3D showcase',
      'Engineered for smooth browsing across fragrance lines and quick product discovery',
    ],
  },
  {
    id: 'b-iris',
    title: 'B-Iris',
    subtitle: 'Interactive terminal music player & spectrum visualizer',
    category: 'Tools & Apps',
    year: '2026',
    role: 'Creator & Developer',
    context: 'Open Source CLI / TUI',
    stack: 'Python · yt-dlp · mpv / ffplay / vlc',
    visual: 'b-iris',
    featured: true,
    stars: 1,
    repoUrl: 'https://github.com/shivamkumar15/B-Iris',
    summary:
      'An interactive Python terminal music player built around YouTube Music universal search, trending charts, lyrics display, local audio downloads, and a live spectrum analyzer.',
    details: [
      'Universal search across tracks, albums, and artists on YouTube Music',
      'Built-in lyrics viewer, trending charts, and local audio downloads via yt-dlp',
      'Real-time terminal spectrum visualizer supporting mpv, ffplay, or vlc playback',
    ],
  },
  {
    id: 'ypomoni-web',
    title: 'Ypomoni Web',
    subtitle: 'Interactive web launch for a personal safety app',
    category: 'Web & Product',
    year: '2026',
    role: 'Frontend Engineer',
    context: 'Product Launch Site',
    stack: 'Next.js 16 · React 19 · Tailwind CSS 4 · Three.js',
    visual: 'ypomoni',
    repoUrl: 'https://github.com/shivamkumar15/Ypomoni-web',
    summary:
      'Marketing and product showcase website for Ypomoni—a personal safety app built around a 3-second SOS hold that alerts trusted contacts, streams live location, and silently preserves evidence.',
    details: [
      'Engineered with Next.js 16 App Router, Turbopack, React 19, and Tailwind CSS 4',
      'Pairs crisp product storytelling with interactive 3D visuals powered by Three.js',
      'Structured for high performance, fast hydration, and mobile-first emergency clarity',
    ],
  },
  {
    id: 'chatapp',
    title: 'ChatApp',
    subtitle: 'Real-time multi-user chat with social login',
    category: 'Web & Product',
    year: '2026',
    role: 'Full-Stack Developer',
    context: 'Real-Time Chat · ChatEngine',
    stack: 'React · JavaScript · Firebase Auth · ChatEngine API',
    visual: 'chatapp',
    repoUrl: 'https://github.com/shivamkumar15/ChatApp',
    summary:
      'Real-time multi-user chat web app built with JavaScript, Firebase Auth, and the ChatEngine API—supporting Google and Facebook sign-in with instant messaging across clients.',
    details: [
      'Authenticates users through Firebase with Google and Facebook sign-in providers',
      'Uses the ChatEngine API to handle real-time messaging, users, and chat rooms',
      'Ships a responsive React UI built with HTML, CSS, and JavaScript',
    ],
  },
  {
    id: 'pocket-lb',
    title: 'Pocket-lb',
    subtitle: 'Multi-account load balancer for Cloudflare Workers AI',
    category: 'Systems & AI',
    year: '2026',
    role: 'Creator & Maintainer',
    context: 'Open Source Proxy',
    stack: 'Python · TypeScript · Docker · Cloudflare AI',
    visual: 'pocket-lb',
    repoUrl: 'https://github.com/shivamkumar15/Pocket-lb',
    summary:
      'A local OpenAI-compatible load-balancing proxy sitting in front of Cloudflare Workers AI—built so tools like OpenCode, Cline, or Aider can seamlessly round-robin across multiple accounts with live visibility.',
    details: [
      'Exposes a drop-in OpenAI-compatible endpoint at localhost:2456/v1 for local coding agents',
      'Distributes requests round-robin across multiple Cloudflare accounts with automatic rate-limit retries',
      'Tracks per-account token usage and request logs inside a built-in HUD web dashboard',
      'Ships containerized with Dockerfile and docker-compose for one-command deployment',
    ],
  },
  {
    id: 'hand-control-rust',
    title: 'Air Mouse (hand-control-rust)',
    subtitle: 'Low-latency hand gesture & offline voice controller',
    category: 'Systems & AI',
    year: '2026',
    role: 'Systems Developer',
    context: 'Open Source Desktop Tool',
    stack: 'Rust · Python · MediaPipe · Vosk · Linux uinput',
    visual: 'air-mouse',
    repoUrl: 'https://github.com/shivamkumar15/hand-control-rust',
    summary:
      'Split-architecture Linux laptop controller designed to kill Python GIL input lag: Python streams hand landmarks and optional offline speech JSON lines while Rust drives a native kernel uinput device.',
    details: [
      'Isolates webcam MediaPipe tracking in a thin Python process streaming 21 hand landmarks per frame',
      'Moves gesture recognition and cursor/keyboard/volume control into a native Rust uinput loop',
      'Supports optional offline voice commands via Vosk spawned and parsed directly from Rust',
      'Includes --dry-run, --debug telemetry, and --preview modes for safe calibration',
    ],
  },
  {
    id: 'dranzer',
    title: 'Dranzer (BitBeast Hyprland)',
    subtitle: 'Modular Linux desktop theme system & CLI switcher',
    category: 'Tools & Apps',
    year: '2026',
    role: 'Creator & Designer',
    context: 'Open Source Rice',
    stack: 'Lua · CSS · Python · Shell · GLSL',
    visual: 'dranzer',
    stars: 3,
    repoUrl: 'https://github.com/shivamkumar15/Dranzer',
    summary:
      'Most-starred open-source repository: a unified Arch/Hyprland theming framework inspired by Beyblade BitBeasts that swaps your entire Wayland environment with a single command.',
    details: [
      'Single `bitbeast` CLI switches Hyprland, Waybar, Kitty, Rofi, Cava, Fastfetch, and wallpapers together',
      'Supports both Hyprland 0.57+ Lua configuration and legacy hyprland.conf seamlessly',
      'Combines custom GLSL shaders, CSS styling, and modular Python/Shell orchestration',
    ],
  },
];

export const ARCHIVE_REPOS: ArchiveRepo[] = [
  {
    name: 'ChatApp',
    description: 'Real-time multi-user browser chat powered by JavaScript and the ChatEngine API.',
    language: 'JavaScript',
    url: 'https://github.com/shivamkumar15/ChatApp',
    stars: 2,
    year: '2026',
  },
  {
    name: 'ProacctiveManufacturingAuditor',
    description: 'Audit workflow web app condensing lengthy manufacturing reviews into under 60 seconds.',
    language: 'TypeScript',
    url: 'https://github.com/shivamkumar15/ProacctiveManufacturingAuditor',
    stars: 1,
    year: '2025',
  },
  {
    name: 'AdmissionPartner-Medical',
    description: 'Medical college discovery web app built for a teacher using structured admission datasets.',
    language: 'TypeScript',
    url: 'https://github.com/shivamkumar15/AdmissionPartner-Medical',
    year: '2026',
  },
  {
    name: 'TempleOS',
    description: 'TempleOS fork integrating a minimal RTL8139 TCP/IP stack and network manager.',
    language: 'HolyC',
    url: 'https://github.com/shivamkumar15/TempleOS',
    year: '2026',
  },
  {
    name: 'Voice-Assistant',
    description: 'Offline desktop assistant with faster-whisper STT, wake-word mode, and system automation.',
    language: 'Python / Rust',
    url: 'https://github.com/shivamkumar15/Voice-Assistant',
    stars: 1,
    year: '2026',
  },
  {
    name: 'aamina',
    description: 'Rust async audio core (Tokio, Cpal, Ringbuf) paired with a cross-platform Flutter app.',
    language: 'Rust / Dart',
    url: 'https://github.com/shivamkumar15/aamina',
    stars: 1,
    year: '2026',
  },
  {
    name: 'Air-Quality_Monitor',
    description: 'Arduino Uno indoor air quality monitor using MQ135 gas & DHT11 sensors with LCD alerts.',
    language: 'C++',
    url: 'https://github.com/shivamkumar15/Air-Quality_Monitor',
    year: '2026',
  },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    role: 'Chief Technology Officer',
    company: 'Gamanchis',
    period: 'Jan 2026 – Present',
    location: 'Patna, India',
    url: 'https://gamanchis.com/',
    summary:
      'Leading technology end to end at Gamanchis, a D2C brand selling 100% natural Ayurvedic soaps—owning architecture, design, code, deployment, payments, and logistics integrations.',
    highlights: [
      'Rebuilt the storefront from Shopify to a custom React and TypeScript application, reducing load times by 40%.',
      'Designed and deployed a serverless backend on Cloudflare Workers, D1, and KV for catalog, orders, and media uploads.',
      'Integrated Cashfree payments with server-side verification and webhook handling alongside Shiprocket dispatch & tracking sync.',
      'Built an intuitive custom admin dashboard empowering the team to manage products, orders, and content without coding.',
    ],
    stack: 'React.js · TypeScript · Cloudflare Workers · D1 · KV · Cashfree · Shiprocket',
  },
];

export const SKILL_GROUPS = [
  {
    number: '01.',
    title: 'Frontend & Product',
    items: 'TypeScript, React.js, Next.js 16, JavaScript, Tailwind CSS, Vite, Three.js, HTML & CSS',
    note: 'Top LinkedIn skills: TypeScript, Product Development, and React.js.',
  },
  {
    number: '02.',
    title: 'Backend & Edge',
    items: 'Cloudflare Workers, D1, KV, Node.js, Express, Firebase, Supabase, PostgreSQL, MongoDB',
    note: 'Focused on fast serverless APIs, reliable webhooks, and zero-ops hosting.',
  },
  {
    number: '03.',
    title: 'Systems & AI Tooling',
    items: 'Rust, Python, C++, HolyC, MediaPipe, Vosk, faster-whisper, Docker, Linux uinput',
    note: 'Building low-latency native controllers, local AI proxies, and embedded hardware.',
  },
  {
    number: '04.',
    title: 'Mobile & Linux Craft',
    items: 'Dart, Flutter, Kotlin, Arch Linux, Hyprland, Lua, Shell scripting, Git & CI/CD',
    note: 'Daily-driving Arch Linux (Hyprland) with custom theme and workflow automation.',
  },
];

export const EDUCATION: EducationItem[] = [
  {
    institution: "SVKM's NMIMS Mukesh Patel School of Technology Management & Engineering",
    degree: 'Bachelor of Engineering, Computer Engineering',
    period: 'July 2026 – 2030',
  },
  {
    institution: 'Swaraj Senior Secondary School',
    degree: 'High School Diploma, Science',
    period: '2024 – 2026',
  },
  {
    institution: 'KIIT International School',
    degree: 'IGCSE',
    period: '2022 – 2024',
  },
];

export const CERTIFICATIONS: CertificationItem[] = [
  {
    title: 'Google AI Essentials',
    category: 'Foundational AI Certification',
  },
  {
    title: 'United Hacks V3',
    category: 'Hackathon Credential',
  },
];

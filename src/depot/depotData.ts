/**
 * Configuration and real portfolio content for Shivam Kumar's 7 shipping
 * containers in the interactive 3D Depot hero.
 */

export type ContainerSizeKey = 'std' | 'hero' | 'cube';

export interface DepotChip {
  label: string;
  href?: string;
  action?: 'scroll-portfolio';
}

export interface DepotContainerDef {
  id: 'process' | 'work' | 'about' | 'kit' | 'hello' | 'do' | 'archive';
  label: string;
  color: string;
  ink: string;
  size: ContainerSizeKey;
  /** Design coordinates (1440×900 frame): x right, y down, z towards camera */
  pos: [number, number, number];
  /** Euler XYZ in radians */
  rot: [number, number, number];
  eyebrow: string;
  titlePrefix: string;
  titleAccent: string;
  titleSuffix?: string;
  body?: string;
  chips?: DepotChip[];
  emailCta?: {
    label: string;
    href: string;
  };
  secondaryLink?: {
    label: string;
    href: string;
  };
}

export const CONTAINER_DIMS: Record<ContainerSizeKey, { L: number; H: number; D: number }> = {
  std: { L: 252, H: 104, D: 104 },
  hero: { L: 430, H: 158, D: 140 },
  cube: { L: 142, H: 96, D: 112 },
};

export const DEPOT_COLORS = {
  page: '#E27657',
  word: '#F6EDE1',
  navy: '#1F2E5C',
  mustard: '#E0A93B',
  ivory: '#F2EBDD',
  sky: '#8FC3E6',
  inside: '#1A1D2B',
  steel: '#E4E1DC',
  bolts: '#9b968f',
  lockRods: '#d8d3cb',
  cable: '#d9d6d0',
  accent: '#F0653F',
};

export const DEPOT_CONTAINERS: DepotContainerDef[] = [
  {
    id: 'process',
    label: 'PROCESS',
    color: DEPOT_COLORS.ivory,
    ink: DEPOT_COLORS.navy,
    size: 'std',
    pos: [352, 575, 34],
    rot: [0.22, -0.52, 0.27],
    eyebrow: '04 / PROCESS',
    titlePrefix: 'How I ',
    titleAccent: 'ship.',
    body: 'Own the product end to end—architecture, code, Cloudflare edge deploys, payments, and webhooks. Replaced Shopify at Gamanchis for 40% faster load times.',
  },
  {
    id: 'work',
    label: 'THE\nWORK',
    color: DEPOT_COLORS.navy,
    ink: '#FFFFFF',
    size: 'hero',
    pos: [676, 620, 0],
    rot: [0.14, 0.06, 0],
    eyebrow: '03 / THE WORK',
    titlePrefix: 'Selected ',
    titleAccent: 'work.',
    chips: [
      { label: 'Gamanchis ↗', href: 'https://gamanchis.com/' },
      { label: 'Kasetoo Clothing ↗', href: 'https://github.com/shivamkumar15/kasetoo-clothing' },
      { label: 'Policy Hub ↗', href: 'https://github.com/shivamkumar15/PublicPolicyHub' },
      { label: 'Madhukunj ↗', href: 'https://github.com/shivamkumar15/madhukunj' },
      { label: 'B-Iris ↗', href: 'https://github.com/shivamkumar15/B-Iris' },
    ],
  },
  {
    id: 'about',
    label: 'ABOUT\nME',
    color: DEPOT_COLORS.mustard,
    ink: '#FFFFFF',
    size: 'cube',
    pos: [560, 500, -6],
    rot: [0.16, 0.2, 0],
    eyebrow: '01 / HELLO',
    titlePrefix: 'Hi, I’m ',
    titleAccent: 'Shivam.',
    body: 'CTO at Gamanchis & B.E. Computer Engineering student at NMIMS MPSTME (2026–2030), based in Patna, India. Daily-driving Arch Linux.',
  },
  {
    id: 'kit',
    label: 'TOOL\nKIT',
    color: DEPOT_COLORS.sky,
    ink: '#FFFFFF',
    size: 'cube',
    pos: [556, 410, -14],
    rot: [0.18, 0.14, 0],
    eyebrow: '05 / TOOL KIT',
    titlePrefix: 'My ',
    titleAccent: 'stack.',
    chips: [
      { label: 'TypeScript' },
      { label: 'React' },
      { label: 'Cloudflare' },
      { label: 'Rust' },
      { label: 'Python' },
      { label: 'Next.js' },
    ],
  },
  {
    id: 'hello',
    label: 'SAY\nHELLO',
    color: DEPOT_COLORS.sky,
    ink: '#FFFFFF',
    size: 'std',
    pos: [792, 474, -40],
    rot: [0.24, -0.2, -0.4],
    eyebrow: '07 / SAY HELLO',
    titlePrefix: 'Got an ',
    titleAccent: 'idea?',
    body: 'Open to engineering collaborations, freelance product builds, and technical internships starting in 2026.',
    emailCta: {
      label: 'shivamk4025@gmail.com',
      href: 'mailto:shivamk4025@gmail.com',
    },
    secondaryLink: {
      label: 'Resume PDF ↗',
      href: `${import.meta.env.BASE_URL}assets/aistudio/Profile__1__8f494577.pdf`,
    },
  },
  {
    id: 'do',
    label: 'WHAT\nI DO',
    color: DEPOT_COLORS.navy,
    ink: '#FFFFFF',
    size: 'std',
    pos: [1000, 592, 28],
    rot: [0.22, -0.4, -0.4],
    eyebrow: '02 / WHAT I DO',
    titlePrefix: 'What I ',
    titleAccent: 'do.',
    chips: [
      { label: 'Full-stack Web' },
      { label: 'Edge APIs' },
      { label: 'Systems & Rust' },
      { label: 'AI Tooling' },
    ],
  },
  {
    id: 'archive',
    label: 'ARCHIVE',
    color: DEPOT_COLORS.mustard,
    ink: '#FFFFFF',
    size: 'std',
    pos: [1196, 616, 120],
    rot: [0.2, -0.28, -0.32],
    eyebrow: '06 / ARCHIVE',
    titlePrefix: 'More ',
    titleAccent: 'repos.',
    body: '27 public GitHub repos spanning a HolyC TCP/IP stack (TempleOS), offline Whisper voice assistant, Rust audio DSP (aamina), and Arduino sensors.',
    secondaryLink: {
      label: 'github.com/shivamkumar15 ↗',
      href: 'https://github.com/shivamkumar15',
    },
  },
];

/** Settle offsets when supporting containers are hoisted out of the pile */
export const SUPPORT_DROPS: Record<
  string,
  Array<{ id: DepotContainerDef['id']; dy: number; drotX?: number; drotZ?: number }>
> = {
  about: [{ id: 'kit', dy: 90 }],
  work: [
    { id: 'about', dy: 194 },
    { id: 'kit', dy: 194 },
    { id: 'hello', dy: 126, drotZ: 0.3, drotX: -0.05 },
  ],
};

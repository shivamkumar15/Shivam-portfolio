import type { CSSProperties } from 'react';
import type { ProjectVisualKind } from '../data/portfolioData';
import gamanchisImg from '../assets/images/projects/gamanchis.webp';
import gamanchis2Img from '../assets/images/projects/gamanchis-2.webp';
import gamanchis3Img from '../assets/images/projects/gamanchis-3.webp';
import kasetooImg from '../assets/images/projects/kasetoo.webp';
import kasetoo2Img from '../assets/images/projects/kasetoo-2.webp';
import kasetoo3Img from '../assets/images/projects/kasetoo-3.webp';
import policyHubImg from '../assets/images/projects/policy-hub.webp';
import policyHub2Img from '../assets/images/projects/policy-hub-2.webp';
import policyHub3Img from '../assets/images/projects/policy-hub-3.webp';
import madhukunjImg from '../assets/images/projects/madhukunj.webp';
import madhukunj2Img from '../assets/images/projects/madhukunj-2.webp';
import madhukunj3Img from '../assets/images/projects/madhukunj-3.webp';
import bIrisImg from '../assets/images/projects/b-iris.webp';
import ypomoniImg from '../assets/images/projects/ypomoni.webp';
import chatappImg from '../assets/images/projects/chatapp.webp';
import pocketLbImg from '../assets/images/projects/pocket-lb.webp';
import dranzerImg from '../assets/images/projects/dranzer.webp';

const PROJECT_IMAGES: Partial<Record<ProjectVisualKind, string[]>> = {
  gamanchis: [gamanchisImg, gamanchis2Img, gamanchis3Img],
  kasetoo: [kasetooImg, kasetoo2Img, kasetoo3Img],
  'policy-hub': [policyHubImg, policyHub2Img, policyHub3Img],
  madhukunj: [madhukunjImg, madhukunj2Img, madhukunj3Img],
  'b-iris': [bIrisImg],
  ypomoni: [ypomoniImg],
  chatapp: [chatappImg],
  'pocket-lb': [pocketLbImg],
  dranzer: [dranzerImg],
};

interface ProjectCardVisualProps {
  kind: ProjectVisualKind;
  title: string;
  compact?: boolean;
}

/**
 * Bespoke editorial architectural visuals tailored to each real project —
 * matching the warm archival palette (#e9e6de / #121210 / #cf442a) with crisp
 * vector schematics instead of unrelated stock photography.
 */
export function ProjectCardVisual({ kind, title, compact = false }: ProjectCardVisualProps) {
  const images = PROJECT_IMAGES[kind];
  if (images) {
    if (images.length === 1) {
      return (
        <img
          src={images[0]}
          alt={`${title} screenshot`}
          className="w-full h-full object-cover object-top"
          loading="lazy"
          decoding="async"
        />
      );
    }
    const n = images.length;
    return (
      <div className="w-full h-full overflow-hidden" aria-label={`${title} screenshots`}>
        <div
          className="project-scroll-track flex flex-col w-full"
          style={{
            height: `${n * 100}%`,
            '--scroll-end': `-${((n - 1) / n) * 100}%`,
            '--scroll-duration': `${(n - 1) * 2}s`,
          } as CSSProperties}
        >
          {images.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`${title} screenshot ${i + 1}`}
              className="w-full flex-1 min-h-0 object-cover object-top"
              loading="lazy"
              decoding="async"
            />
          ))}
        </div>
      </div>
    );
  }

  const pad = compact ? 'p-4 sm:p-7' : 'p-4 sm:p-6';

  switch (kind) {
    case 'gamanchis':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#181816] text-[#f6f5f1] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} edge commerce architecture diagram`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#a8a49b]">
            <span>gamanchis.com</span>
            <span className="text-[#e06a4d]">−40% load time</span>
          </div>

          <div className="grid grid-cols-3 gap-2 my-auto py-3">
            <div className="rounded-xl border border-[#32312c] bg-[#21201d] p-2.5 space-y-1 min-w-0">
              <p className="text-[9px] font-mono-meta text-[#a8a49b]">Storefront</p>
              <p className="font-display text-xs font-semibold leading-tight whitespace-nowrap">React + TS</p>
              <p className="text-[10px] text-[#8d8980] truncate">SEO ready</p>
            </div>
            <div className="rounded-xl border border-[#cf442a]/60 bg-[#251f1c] p-2.5 space-y-1 min-w-0">
              <p className="text-[9px] font-mono-meta text-[#e06a4d]">Edge API</p>
              <p className="font-display text-xs font-semibold leading-tight whitespace-nowrap">Workers</p>
              <p className="text-[10px] text-[#c2aba3] truncate">D1 · KV</p>
            </div>
            <div className="rounded-xl border border-[#32312c] bg-[#21201d] p-2.5 space-y-1 min-w-0">
              <p className="text-[9px] font-mono-meta text-[#a8a49b]">Fulfillment</p>
              <p className="font-display text-xs font-semibold leading-tight whitespace-nowrap">Ops Stack</p>
              <p className="text-[10px] text-[#8d8980] truncate">Cashfree</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#8d8980] border-t border-[#2b2a26] pt-3">
            <span>Shopify migration → Custom Admin</span>
            <span className="font-mono-meta">Edge</span>
          </div>
        </div>
      );

    case 'kasetoo':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#ebe9e2] text-[#121210] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} 3D fashion showroom rail schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#5f5d55]">
            <span>K2C · 3D Flagship</span>
            <span>React 19 · Three.js</span>
          </div>

          <div className="my-auto py-2 grid grid-cols-3 gap-2">
            {[
              { rail: 'Evening', sub: 'PERLÉ', tone: 'bg-[#181816] text-[#f6f5f1] border-[#181816]' },
              { rail: 'Streetwear', sub: 'Offcut', tone: 'bg-[#f6f5f1] text-[#121210] border-[#cf442a]/60' },
              { rail: 'Active', sub: '3D Rail', tone: 'bg-[#f6f5f1] text-[#121210] border-[#d6d3ca]' },
            ].map((item) => (
              <div
                key={item.rail}
                className={`rounded-xl border p-2.5 flex flex-col justify-between h-24 ${item.tone}`}
              >
                <span className="font-mono-meta text-[9px] opacity-75">{item.sub}</span>
                <div className="space-y-1">
                  <div className="h-1 w-full rounded-full bg-current opacity-20" />
                  <p className="font-display text-xs font-semibold leading-tight">{item.rail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5f5d55] border-t border-[#d6d3ca] pt-3">
            <span>Dual clothing-rail showroom</span>
            <span className="font-mono-meta">Motion</span>
          </div>
        </div>
      );

    case 'madhukunj':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#1c1714] text-[#f6f5f1] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} 3D incense gallery schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#b5a99c]">
            <span>Madhukunj</span>
            <span className="text-[#e08b5a]">100+ Fragrances</span>
          </div>

          <div className="my-auto py-2 flex items-end justify-center gap-3">
            {[
              { label: 'Incense', h: 'h-16', accent: false },
              { label: '3D Gallery', h: 'h-24', accent: true },
              { label: 'Dhoop', h: 'h-14', accent: false },
            ].map((p) => (
              <div
                key={p.label}
                className={`flex-1 ${p.h} rounded-t-xl border flex flex-col items-center justify-end pb-2.5 px-1.5 ${
                  p.accent
                    ? 'border-[#e08b5a]/70 bg-[#2a201b] text-[#f6f5f1]'
                    : 'border-[#3a312b] bg-[#241e1a] text-[#c7bbb0]'
                }`}
              >
                <div
                  className={`w-6 h-1 rounded-full mb-1.5 ${
                    p.accent ? 'bg-[#e08b5a]' : 'bg-[#6b5e54]'
                  }`}
                />
                <span className="font-mono-meta text-[9px] text-center leading-tight">
                  {p.label}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#a99c90] border-t border-[#322923] pt-3">
            <span>Shri Balaji Incense Industries</span>
            <span className="font-mono-meta">Three.js</span>
          </div>
        </div>
      );

    case 'b-iris':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#14171c] text-[#f0f2f5] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} terminal music player spectrum schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#97a1b2]">
            <span>b-iris tui</span>
            <span>YT Music · yt-dlp</span>
          </div>

          <div className="my-auto py-2 space-y-2.5">
            <div className="rounded-lg border border-[#2c3340] bg-[#1b2028] px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-mono-meta text-[10px] text-[#97a1b2] truncate">
                search: universal tracks, lyrics…
              </span>
              <span className="font-mono-meta text-[9px] text-[#e0795f] shrink-0">mpv</span>
            </div>
            <div className="rounded-lg border border-[#cf442a]/40 bg-[#1e1b1d] px-3 py-3 flex items-end gap-1 h-16">
              {[28, 56, 84, 42, 95, 68, 38, 76, 52, 88, 60, 34, 72, 48].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-[#e0795f]/85"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#97a1b2] border-t border-[#262c36] pt-3">
            <span>Spectrum visualizer + lyrics</span>
            <span className="font-mono-meta">Python</span>
          </div>
        </div>
      );

    case 'pocket-lb':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#ebe9e2] text-[#121210] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} round-robin proxy topology diagram`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#5f5d55]">
            <span>localhost:2456/v1</span>
            <span>Round-Robin</span>
          </div>

          <div className="grid grid-cols-12 items-center gap-2 sm:gap-2.5 my-auto py-2 sm:py-3">
            <div className="col-span-4 rounded-xl bg-[#f6f5f1] border border-[#d6d3ca] p-2 sm:p-3 min-w-0">
              <p className="text-[9px] sm:text-[10px] font-mono-meta text-[#6d6a62]">Client</p>
              <p className="font-display text-xs sm:text-sm font-semibold mt-0.5 leading-tight">OpenAI API</p>
            </div>

            <div className="col-span-4 rounded-xl bg-[#121210] text-[#f6f5f1] p-2 sm:p-3 text-center min-w-0">
              <p className="text-[9px] sm:text-[10px] font-mono-meta text-[#d6d3ca]">Proxy</p>
              <p className="font-display text-xs sm:text-sm font-semibold mt-0.5 leading-tight">Pocket-lb</p>
              <p className="text-[9px] sm:text-[10px] text-[#e06a4d] mt-0.5 truncate">Retry + Track</p>
            </div>

            <div className="col-span-4 flex flex-col gap-1 sm:gap-1.5 min-w-0">
              <div className="rounded-lg bg-[#f6f5f1] border border-[#d6d3ca] px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono-meta truncate">
                CF Acct #1
              </div>
              <div className="rounded-lg bg-[#f6f5f1] border border-[#d6d3ca] px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono-meta truncate">
                CF Acct #2
              </div>
              <div className="rounded-lg bg-[#f6f5f1] border border-[#cf442a]/50 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono-meta text-[#cf442a] truncate">
                CF Acct #3
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5f5d55] border-t border-[#d6d3ca] pt-3">
            <span>Auto-retry on rate limits</span>
            <span className="font-mono-meta">Docker</span>
          </div>
        </div>
      );

    case 'air-mouse':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#e6e3db] text-[#121210] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} MediaPipe to Rust uinput pipeline schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#5a5850]">
            <span>21 landmarks / frame</span>
            <span>Linux uinput</span>
          </div>

          <div className="my-auto py-2 flex items-center justify-between gap-4">
            <svg
              viewBox="0 0 120 120"
              className="w-20 h-20 sm:w-28 sm:h-28 shrink-0 text-[#121210]"
              fill="none"
              aria-hidden="true"
            >
              {/* Minimal architectural hand-landmark constellation */}
              <path
                d="M60 96 L52 68 L42 40 M60 96 L60 62 L58 26 M60 96 L70 64 L76 32 M60 96 L80 70 L90 46 M52 68 L30 58 L22 46"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              {[
                [60, 96], [52, 68], [42, 40], [60, 62], [58, 26],
                [70, 64], [76, 32], [80, 70], [90, 46], [30, 58], [22, 46],
              ].map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={idx === 2 || idx === 4 ? 4 : 2.8}
                  fill={idx === 2 || idx === 4 ? '#cf442a' : '#121210'}
                />
              ))}
            </svg>

            <div className="flex-1 space-y-2 text-xs">
              <div className="pb-2 border-b border-[#cfccc2]">
                <p className="font-mono-meta text-[10px] text-[#6d6a62]">tracker.py · voice.py</p>
                <p className="font-medium mt-0.5">JSON stream (MediaPipe + Vosk)</p>
              </div>
              <div>
                <p className="font-mono-meta text-[10px] text-[#cf442a]">air-mouse (Rust)</p>
                <p className="font-medium mt-0.5">Zero-GIL native input loop</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5a5850] border-t border-[#d0cdc4] pt-3">
            <span>Gesture + offline voice control</span>
            <span className="font-mono-meta">Rust</span>
          </div>
        </div>
      );

    case 'ypomoni':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#1c1b18] text-[#f6f5f1] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} 3-second SOS interface graphic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#9e9a91]">
            <span>Personal Safety</span>
            <span>Next.js 16 · Three.js</span>
          </div>

          <div className="my-auto flex items-center justify-center py-2">
            <div className="relative flex items-center justify-center w-36 h-36">
              <div className="absolute inset-0 rounded-full border border-[#3a3833]" />
              <div className="absolute inset-3 rounded-full border border-[#54514a]" />
              <div className="w-20 h-20 rounded-full bg-[#cf442a] flex flex-col items-center justify-center shadow-lg">
                <span className="font-display text-xl font-bold tracking-tight">SOS</span>
                <span className="font-mono-meta text-[10px] text-[#f6f5f1]/85">Hold 3s</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px] text-[#9e9a91] border-t border-[#2d2c28] pt-3">
            <span className="truncate">Live location · Evidence capture</span>
            <span className="font-mono-meta shrink-0">React 19</span>
          </div>
        </div>
      );

    case 'dranzer':
      return (
        <div
          className={`w-full h-full ${pad} bg-[#15181d] text-[#f0f2f5] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} Hyprland tiling desktop preview schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#97a1b2]">
            <span>bitbeast cli</span>
            <span>Hyprland 0.57+</span>
          </div>

          <div className="my-auto grid grid-cols-12 gap-2 sm:gap-2.5 h-28 sm:h-36 py-1 sm:py-2">
            <div className="col-span-7 rounded-lg border border-[#313845] bg-[#1e232b] p-3 flex flex-col justify-between">
              <span className="font-mono-meta text-[10px] text-[#7ea1ff]">kitty · nvim</span>
              <div className="space-y-1.5">
                <div className="h-1.5 w-3/4 rounded-full bg-[#384152]" />
                <div className="h-1.5 w-1/2 rounded-full bg-[#cf442a]/80" />
                <div className="h-1.5 w-2/3 rounded-full bg-[#384152]" />
              </div>
            </div>
            <div className="col-span-5 flex flex-col gap-2.5">
              <div className="flex-1 rounded-lg border border-[#313845] bg-[#1e232b] p-2.5 flex flex-col justify-between">
                <span className="font-mono-meta text-[10px] text-[#97a1b2]">waybar</span>
                <div className="h-1.5 w-full rounded-full bg-[#384152]" />
              </div>
              <div className="flex-1 rounded-lg border border-[#cf442a]/50 bg-[#231d1f] p-2.5 flex flex-col justify-between">
                <span className="font-mono-meta text-[10px] text-[#e0795f]">cava · rofi</span>
                <div className="flex items-end gap-1 h-4">
                  {[35, 70, 95, 55, 80, 45, 65].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-sm bg-[#e0795f]/85"
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#97a1b2] border-t border-[#262c36] pt-3">
            <span>Single-command desktop theming</span>
            <span className="font-mono-meta">Lua · CSS · GLSL</span>
          </div>
        </div>
      );

    case 'policy-hub':
    default:
      return (
        <div
          className={`w-full h-full ${pad} bg-[#f0eee8] text-[#121210] flex flex-col justify-between overflow-hidden`}
          aria-label={`${title} civic platform feed layout schematic`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono-meta text-[#5f5d55]">
            <span>Public Policy Hub</span>
            <span>Civic Platform</span>
          </div>

          <div className="my-auto space-y-2.5 py-2">
            {[
              { tag: 'Issue Report', line: 'w-4/5', accent: true },
              { tag: 'Policy Update', line: 'w-3/5', accent: false },
              { tag: 'Community Thread', line: 'w-11/12', accent: false },
            ].map((row) => (
              <div
                key={row.tag}
                className="rounded-lg bg-[#f9f8f4] border border-[#dcd9d0] px-3.5 py-2.5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <p className={`text-[10px] font-mono-meta ${row.accent ? 'text-[#cf442a]' : 'text-[#6d6a62]'}`}>
                    {row.tag}
                  </p>
                  <div className={`h-2 ${row.line} rounded-full bg-[#e3e0d7]`} />
                </div>
                <span className="text-[11px] font-mono-meta text-[#7b786f]">Thread →</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#5f5d55] border-t border-[#d8d5cc] pt-3">
            <span>React · Express · Firebase · Supabase</span>
            <span className="font-mono-meta">Full-Stack</span>
          </div>
        </div>
      );
  }
}

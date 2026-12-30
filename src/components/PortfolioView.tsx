import { useMemo, useState } from 'react';
import { ArrowUpRight, FileDown, Github, Linkedin, Mail, RotateCcw, Star } from 'lucide-react';
import {
  ARCHIVE_REPOS,
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  HERO_IMAGE,
  PORTFOLIO_METRICS,
  PORTFOLIO_PROJECTS,
  PROFILE,
  SKILL_GROUPS,
  type PortfolioProject,
  type ProjectCategory,
} from '../data/portfolioData';
import { ProjectCardVisual } from './ProjectCardVisual';
import { ProjectModal } from './ProjectModal';
import { ContactModal } from './ContactModal';

const CATEGORIES: ProjectCategory[] = ['All', 'Web & Product', 'Systems & AI', 'Tools & Apps'];

interface PortfolioViewProps {
  onRequestRestore: () => void;
}

export function PortfolioView({ onRequestRestore }: PortfolioViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory>('All');
  const [activeProject, setActiveProject] = useState<PortfolioProject | null>(null);
  const [contactOpen, setContactOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const visibleProjects = useMemo(() => {
    if (selectedCategory === 'All') return PORTFOLIO_PROJECTS;
    return PORTFOLIO_PROJECTS.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-[#121210] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-[#f6f5f1]/95 backdrop-blur-sm border-b border-[#dfddd5]">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#121210] whitespace-nowrap shrink-0"
          >
            {PROFILE.name}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5a5850]"
          >
            <a href="#work" className="hover:text-[#121210] transition-colors whitespace-nowrap shrink-0">
              Work
            </a>
            <a href="#experience" className="hover:text-[#121210] transition-colors whitespace-nowrap shrink-0">
              Experience
            </a>
            <a href="#skills" className="hover:text-[#121210] transition-colors whitespace-nowrap shrink-0">
              Skills
            </a>
            <a href="#education" className="hover:text-[#121210] transition-colors whitespace-nowrap shrink-0">
              Education
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="px-4 py-2 rounded-full bg-[#121210] text-[#f6f5f1] text-xs font-semibold hover:bg-[#cf442a] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121210]"
          >
            Get in Touch
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Split-screen editorial Hero */}
        <section className="max-w-7xl mx-auto px-6 sm:px-10 pt-10 pb-12 sm:pt-14 sm:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="min-w-0 lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#cf442a] tracking-wide">
                  {PROFILE.roleLine}
                </p>
                <h2 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] headline-balance">
                  {PROFILE.headline}
                </h2>
                <p className="text-base sm:text-lg text-[#4f4d46] leading-relaxed max-w-xl">
                  {PROFILE.lead}
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#work"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#121210] text-[#f6f5f1] text-sm font-semibold hover:bg-[#cf442a] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explore Work</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <a
                    href={PROFILE.resumePdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#d6d3ca] text-sm font-medium text-[#121210] hover:bg-[#eae8e1] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileDown className="w-4 h-4" aria-hidden="true" />
                    <span>Resume PDF</span>
                  </a>
                  <button
                    type="button"
                    onClick={onRequestRestore}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#5a5850] hover:text-[#121210] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tear Again</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5a5850]">
                  <a
                    href={PROFILE.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#121210] transition-colors"
                  >
                    <Github className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>shivamkumar15</span>
                  </a>
                  <a
                    href={PROFILE.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[#121210] transition-colors"
                  >
                    <Linkedin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>LinkedIn</span>
                  </a>
                  <a
                    href={`mailto:${PROFILE.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-[#121210] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{PROFILE.email}</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl bg-[#e4e2dc] aspect-[4/3] lg:h-full lg:aspect-auto lg:min-h-[300px]">
                {heroImgFailed ? (
                  <div className="w-full h-full flex items-center justify-center p-10 text-center text-[#5a5850] font-display text-xl">
                    Shivam Kumar · Builder &amp; CTO
                  </div>
                ) : (
                  <img
                    src={HERO_IMAGE}
                    alt="Collage of Shivam Kumar's live projects: Gamanchis storefront, Kasetoo 3D showroom, B-Iris terminal player, and Dranzer desktop"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column metric strip below hero split */}
          <div className="mt-12 pt-8 border-t border-[#dfddd5] grid grid-cols-2 lg:grid-cols-4 gap-8">
            {PORTFOLIO_METRICS.map((m) => (
              <div key={m.label} className="space-y-1">
                <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                  {m.value}
                </p>
                <p className="text-xs sm:text-sm text-[#5a5850]">{m.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Featured Projects Section */}
        <section id="work" className="scroll-mt-16 max-w-7xl mx-auto px-6 sm:px-10 py-14 border-t border-[#dfddd5]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Featured Projects
              </h2>
              <p className="text-sm sm:text-base text-[#5a5850] max-w-lg">
                Featured web platforms, 3D storefronts, and interactive tools—starting with Gamanchis, Kasetoo Clothing, Public Policy Hub, Madhukunj, and B-Iris.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter projects by category"
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#ebe9e2] self-start sm:self-auto"
            >
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    aria-pressed={active}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#121210] ${
                      active
                        ? 'bg-[#f6f5f1] text-[#121210] shadow-xs'
                        : 'text-[#5a5850] hover:text-[#121210]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {visibleProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onSelect={() => setActiveProject(project)}
              />
            ))}
          </div>

          {/* Hairline-divided Open-Source Repository Index */}
          <div className="mt-16 pt-12 border-t border-[#dfddd5]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <h3 className="font-display text-2xl font-bold tracking-tight">
                  More from GitHub
                </h3>
                <p className="text-sm text-[#5a5850] mt-1">
                  Additional original repositories spanning HolyC networking, audio DSP, Arduino hardware, and full-stack apps.
                </p>
              </div>
              <a
                href={PROFILE.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#121210] hover:text-[#cf442a] transition-colors whitespace-nowrap shrink-0"
              >
                <span>View all 27 repos</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="divide-y divide-[#dfddd5] border-t border-b border-[#dfddd5]">
              {ARCHIVE_REPOS.map((repo) => (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group py-4 grid gap-2 sm:grid-cols-12 sm:items-center hover:bg-[#efede6]/70 -mx-3 px-3 rounded-lg transition-colors"
                >
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <span className="font-display text-base font-semibold text-[#121210] group-hover:text-[#cf442a] transition-colors">
                      {repo.name}
                    </span>
                  </div>
                  <p className="sm:col-span-6 text-sm text-[#4f4d46] leading-snug">
                    {repo.description}
                  </p>
                  <div className="sm:col-span-3 flex items-center sm:justify-end gap-2.5 text-xs text-[#6a675f]">
                    <span>{repo.language}</span>
                    {repo.stars ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 font-mono-meta tabular-nums">
                          <Star className="w-3 h-3" aria-hidden="true" />
                          {repo.stars}
                        </span>
                      </>
                    ) : null}
                    <ArrowUpRight
                      className="w-3.5 h-3.5 text-[#7d7a72] group-hover:text-[#cf442a] transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Experience Section */}
        <section id="experience" className="scroll-mt-16 max-w-7xl mx-auto px-6 sm:px-10 py-14 border-t border-[#dfddd5]">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Experience
              </h2>
              <p className="text-sm sm:text-base text-[#5a5850] leading-relaxed">
                Leading product architecture and shipping revenue-critical software end to end.
              </p>
            </div>

            <div className="lg:col-span-8 space-y-8">
              {EXPERIENCE.map((exp) => (
                <div key={`${exp.company}-${exp.role}`} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 sm:gap-6 pb-4 border-b border-[#dfddd5]">
                    <div>
                      <h3 className="font-display text-2xl font-bold tracking-tight">
                        {exp.role} ·{' '}
                        {exp.url ? (
                          <a
                            href={exp.url}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-[#cf442a] transition-colors underline decoration-[#d2cfc6] underline-offset-4"
                          >
                            {exp.company}
                          </a>
                        ) : (
                          exp.company
                        )}
                      </h3>
                      <p className="text-xs text-[#6f6c64] mt-1">{exp.location}</p>
                    </div>
                    <span className="font-mono-meta text-xs text-[#5a5850] tabular-nums whitespace-nowrap">
                      {exp.period}
                    </span>
                  </div>

                  <p className="text-sm sm:text-base text-[#494740] leading-relaxed">
                    {exp.summary}
                  </p>

                  <ul className="space-y-2.5 text-sm text-[#494740]">
                    {exp.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#cf442a] shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="text-xs font-mono-meta text-[#6a675f] pt-2">
                    {exp.stack}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Skills & Stack Section */}
        <section id="skills" className="scroll-mt-16 max-w-7xl mx-auto px-6 sm:px-10 py-14 border-t border-[#dfddd5]">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Skills &amp; Stack
              </h2>
              <p className="text-sm sm:text-base text-[#5a5850] leading-relaxed">
                Grounded in shipping full-stack web products while actively exploring systems design, Rust, and Linux internals.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#dfddd5] border-t border-b border-[#dfddd5]">
              {SKILL_GROUPS.map((group) => (
                <div
                  key={group.number}
                  className="py-6 grid gap-3 sm:grid-cols-12 sm:items-baseline"
                >
                  <span className="sm:col-span-1 font-mono-meta text-xs text-[#cf442a]">
                    {group.number}
                  </span>
                  <h3 className="sm:col-span-4 font-display text-xl font-semibold tracking-tight">
                    {group.title}
                  </h3>
                  <div className="sm:col-span-7 space-y-1">
                    <p className="text-sm text-[#121210] font-medium leading-relaxed">
                      {group.items}
                    </p>
                    <p className="text-xs text-[#6a675f] leading-relaxed">{group.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Education & Certifications Section */}
        <section id="education" className="scroll-mt-16 max-w-7xl mx-auto px-6 sm:px-10 py-14 border-t border-[#dfddd5]">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <h2 className="font-display text-3xl font-bold tracking-tight">Education</h2>
              <div className="divide-y divide-[#dfddd5] border-t border-b border-[#dfddd5]">
                {EDUCATION.map((edu) => (
                  <div key={edu.institution} className="py-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 sm:gap-6">
                    <div className="space-y-1">
                      <h3 className="font-display text-lg font-semibold tracking-tight">
                        {edu.institution}
                      </h3>
                      <p className="text-sm text-[#4f4d46]">{edu.degree}</p>
                    </div>
                    <span className="font-mono-meta text-xs text-[#6a675f] tabular-nums whitespace-nowrap shrink-0">
                      {edu.period}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <h2 className="font-display text-3xl font-bold tracking-tight">Certifications</h2>
              <div className="divide-y divide-[#dfddd5] border-t border-b border-[#dfddd5]">
                {CERTIFICATIONS.map((cert) => (
                  <div key={cert.title} className="py-5 space-y-1">
                    <h3 className="font-display text-lg font-semibold tracking-tight">
                      {cert.title}
                    </h3>
                    <p className="text-xs text-[#6a675f]">{cert.category}</p>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <a
                  href={PROFILE.resumePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#121210] hover:text-[#cf442a] transition-colors underline underline-offset-4"
                >
                  <FileDown className="w-4 h-4" aria-hidden="true" />
                  <span>Open full LinkedIn profile PDF</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Closing Philosophy & Contact CTA */}
        <section id="contact" className="scroll-mt-16 max-w-7xl mx-auto px-6 sm:px-10 py-16 border-t border-[#dfddd5]">
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-serif-editorial text-3xl sm:text-4xl leading-snug tracking-tight headline-balance">
                I like owning a product end to end—the design, the code, the deployment, and the unglamorous details like payments and webhooks.
              </h2>
              <p className="text-xs font-mono-meta text-[#6a675f]">
                Fun fact: daily-driving Arch Linux.
              </p>
            </div>
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm sm:text-base text-[#4f4d46] leading-relaxed">
                Open to engineering collaborations, freelance product builds, and technical internships starting in 2026.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setContactOpen(true)}
                  className="px-6 py-3 rounded-full bg-[#121210] text-[#f6f5f1] text-sm font-semibold hover:bg-[#cf442a] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Get in touch
                </button>
                <button
                  type="button"
                  onClick={onRequestRestore}
                  className="px-4 py-3 text-sm font-medium text-[#121210] hover:text-[#cf442a] transition-colors cursor-pointer whitespace-nowrap shrink-0 underline underline-offset-4"
                >
                  Restore tearable cover
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dfddd5] bg-[#f6f5f1]">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5a5850]">
          <span>© 2026 {PROFILE.name} · {PROFILE.location}</span>
          <div className="flex flex-wrap items-center gap-6">
            <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer" className="hover:text-[#121210] transition-colors">
              GitHub
            </a>
            <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer" className="hover:text-[#121210] transition-colors">
              LinkedIn
            </a>
            <a href={PROFILE.resumePdfUrl} target="_blank" rel="noreferrer" className="hover:text-[#121210] transition-colors">
              Resume PDF
            </a>
            <button
              type="button"
              onClick={onRequestRestore}
              className="hover:text-[#121210] transition-colors cursor-pointer"
            >
              Restore cover
            </button>
          </div>
        </div>
      </footer>

      <ProjectModal project={activeProject} onClose={() => setActiveProject(null)} />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}

interface ProjectCardProps {
  project: PortfolioProject;
  onSelect: () => void;
}

function ProjectCard({ project, onSelect }: ProjectCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group text-left flex flex-col gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#121210] rounded-2xl"
    >
      <div className="w-full overflow-hidden rounded-2xl border border-[#dfddd5] aspect-[16/10] transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
        <ProjectCardVisual kind={project.visual} title={project.title} />
      </div>

      <div className="space-y-1.5 px-1">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#121210] group-hover:text-[#cf442a] transition-colors">
            {project.title}
          </h3>
          <ArrowUpRight
            className="w-5 h-5 text-[#78756c] group-hover:text-[#cf442a] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
            aria-hidden="true"
          />
        </div>
        <p className="text-sm text-[#4f4d46]">{project.subtitle}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6f6c64] pt-0.5">
          <span>{project.category}</span>
          <span aria-hidden="true">·</span>
          <span>{project.context}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-meta tabular-nums">{project.year}</span>
          {project.stars ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-mono-meta tabular-nums">
                <Star className="w-3 h-3" aria-hidden="true" />
                {project.stars}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </button>
  );
}

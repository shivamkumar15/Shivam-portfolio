import { useEffect } from 'react';
import { ArrowUpRight, Github, Star, X } from 'lucide-react';
import type { PortfolioProject } from '../data/portfolioData';
import { ProjectCardVisual } from './ProjectCardVisual';

interface ProjectModalProps {
  project: PortfolioProject | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#121210]/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#f6f5f1] text-[#121210] shadow-2xl border border-[#dfddd5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-[#f6f5f1]/95 backdrop-blur-sm border-b border-[#dfddd5]">
          <div className="flex items-center gap-2 text-xs text-[#5a5850]">
            <span>{project.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-meta tabular-nums">{project.year}</span>
            <span aria-hidden="true">·</span>
            <span>{project.context}</span>
            {project.stars ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-meta tabular-nums">
                  <Star className="w-3 h-3" aria-hidden="true" />
                  {project.stars}
                </span>
              </>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${project.title} details`}
            className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-[#e8e6de] text-[#121210] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#121210]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="group overflow-hidden rounded-xl border border-[#dfddd5] aspect-[16/9]">
            <ProjectCardVisual kind={project.visual} title={project.title} />
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 space-y-4">
              <h2
                id="project-modal-title"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight headline-balance"
              >
                {project.title}
              </h2>
              <p className="text-base text-[#494740] leading-relaxed">{project.summary}</p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#121210] text-[#f6f5f1] text-sm font-semibold hover:bg-[#cf442a] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Visit live site</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}
                {project.repoUrl && (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      project.liveUrl
                        ? 'border border-[#d6d3ca] text-[#121210] hover:bg-[#eae8e1]'
                        : 'bg-[#121210] text-[#f6f5f1] hover:bg-[#cf442a]'
                    }`}
                  >
                    <Github className="w-4 h-4" aria-hidden="true" />
                    <span>View source on GitHub</span>
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t md:border-t-0 md:border-l border-[#dfddd5] pt-4 md:pt-0 md:pl-6">
              <div>
                <p className="text-xs text-[#6f6c64]">Role</p>
                <p className="text-sm font-medium mt-0.5">{project.role}</p>
              </div>
              <div>
                <p className="text-xs text-[#6f6c64]">Stack</p>
                <p className="text-sm font-medium mt-0.5">{project.stack}</p>
              </div>
              <div>
                <p className="text-xs text-[#6f6c64]">Year</p>
                <p className="text-sm font-medium font-mono-meta tabular-nums mt-0.5">{project.year}</p>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-[#dfddd5]">
            <h3 className="font-display text-base font-semibold mb-3">Engineering Highlights</h3>
            <ul className="space-y-2.5 text-sm text-[#494740]">
              {project.details.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#cf442a] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

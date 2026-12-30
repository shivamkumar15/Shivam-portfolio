import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Mail, X } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
}

export function ContactModal({ open, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError('Please fill in your name, email, and a short note.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSubmitted(true);
  };

  const mailtoHref = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
    `Portfolio inquiry from ${name.trim() || 'Visitor'}`
  )}&body=${encodeURIComponent(
    `${message.trim()}\n\n— ${name.trim()} (${email.trim()})`
  )}`;

  const handleResetAndClose = () => {
    setName('');
    setEmail('');
    setMessage('');
    setError('');
    setSubmitted(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#121210]/70 backdrop-blur-sm"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#f6f5f1] text-[#121210] shadow-2xl border border-[#dfddd5] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#dfddd5]">
          <h2 id="contact-modal-title" className="font-display text-xl font-bold tracking-tight">
            Get in Touch
          </h2>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close contact form"
            className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-[#e8e6de] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="py-5 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#121210] text-[#f6f5f1] flex items-center justify-center">
                <Check className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-display text-2xl font-bold">Ready to send</h3>
              <p className="text-sm text-[#5a5850] max-w-sm mx-auto">
                Your note from {name.trim()} is drafted. Open it directly in your email client to send it to {PROFILE.email}.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#121210] text-[#f6f5f1] text-sm font-medium hover:bg-[#cf442a] transition-colors"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>Open in Mail</span>
                </a>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-5 py-2.5 rounded-full border border-[#d6d3ca] text-sm font-medium text-[#121210] hover:bg-[#eae8e1] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-xs text-[#5a5850] border-b border-[#e5e2d9]">
                <a href={`mailto:${PROFILE.email}`} className="hover:text-[#121210] transition-colors inline-flex items-center gap-1">
                  {PROFILE.email}
                </a>
                <span aria-hidden="true">·</span>
                <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer" className="hover:text-[#121210] transition-colors inline-flex items-center gap-0.5">
                  GitHub <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
                <span aria-hidden="true">·</span>
                <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer" className="hover:text-[#121210] transition-colors inline-flex items-center gap-0.5">
                  LinkedIn <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>

              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-[#494740] mb-1.5">
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#d6d3ca] text-sm focus:outline-none focus:border-[#121210]"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-[#494740] mb-1.5">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#d6d3ca] text-sm focus:outline-none focus:border-[#121210]"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-[#494740] mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell me about the product, role, or collaboration..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#d6d3ca] text-sm focus:outline-none focus:border-[#121210] resize-none"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#b42318]">
                  {error}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2 text-sm font-medium text-[#5a5850] hover:text-[#121210] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#121210] text-[#f6f5f1] text-sm font-medium hover:bg-[#cf442a] transition-colors cursor-pointer"
                >
                  Draft email
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

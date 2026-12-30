import { Link } from 'react-router-dom';
import { LockIcon, ShieldCheckIcon, UnblurLogoMark } from './Icons.tsx';

interface FooterProps {
  onOpenDrafts?: () => void;
}

export function Footer({ onOpenDrafts }: FooterProps) {
  return (
    <footer className="border-t border-slate-200/80 bg-white/70 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <UnblurLogoMark className="h-7 w-7" />
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                UNBLUR
              </span>
            </Link>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
              Evidence-backed project brief analyzer. Turn messy client requests into verified,
              editable briefs with zero hallucinated facts.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="chip border-emerald-200 bg-emerald-50 text-emerald-700">
                <LockIcon className="h-3 w-3" />
                Browser-only drafts
              </span>
              <span className="chip border-indigo-200 bg-indigo-50 text-indigo-700">
                <ShieldCheckIcon className="h-3 w-3" />
                Deterministic verification
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-8 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Product</p>
              <ul className="space-y-1.5 text-slate-500">
                <li>
                  <Link to="/" className="transition-colors hover:text-slate-900">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/#features" className="transition-colors hover:text-slate-900">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/#how-it-works" className="transition-colors hover:text-slate-900">
                    How It Works
                  </Link>
                </li>
                {onOpenDrafts && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenDrafts}
                      className="cursor-pointer transition-colors hover:text-slate-900"
                    >
                      Saved Drafts
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Architecture</p>
              <ul className="space-y-1.5 text-slate-500">
                <li>
                  <Link to="/about" className="transition-colors hover:text-slate-900">
                    About &amp; Pipeline
                  </Link>
                </li>
                <li>
                  <Link to="/review" className="transition-colors hover:text-slate-900">
                    Review Workspace
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-200/70 pt-6 text-[11px] text-slate-400 sm:flex-row sm:items-center">
          <p>UNBLUR — AI-Powered Project Brief Analyzer</p>
          <p>Team CodeWizards &middot; HackTheFuture</p>
        </div>
      </div>
    </footer>
  );
}

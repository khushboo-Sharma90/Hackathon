import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FolderIcon, MenuIcon, UnblurLogoMark, XIcon } from './Icons.tsx';
import { buttonMotion, EASE_OUT } from './motion.ts';

interface NavbarProps {
  draftCount?: number;
  onOpenDrafts?: () => void;
  onStartAnalyzing?: () => void;
}

export function Navbar({ draftCount = 0, onOpenDrafts, onStartAnalyzing }: NavbarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleSectionLink(sectionId: string) {
    setMobileOpen(false);
    if (pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  function handlePrimaryAction() {
    setMobileOpen(false);
    if (onStartAnalyzing) {
      onStartAnalyzing();
      return;
    }
    if (pathname === '/') {
      document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      navigate('/#analyzer');
      window.setTimeout(() => {
        document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  }

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/80 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
        >
          <UnblurLogoMark className="h-8 w-8 shadow-sm" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            UNBLUR
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          <Link
            to="/"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              pathname === '/'
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
            }`}
          >
            Home
          </Link>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 hover:text-slate-900"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('features')}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 hover:text-slate-900"
          >
            Features
          </button>
          <Link
            to="/about"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              pathname === '/about'
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
            }`}
          >
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {onOpenDrafts && (
            <motion.button
              {...buttonMotion}
              type="button"
              onClick={onOpenDrafts}
              className="btn btn-secondary btn-sm inline-flex h-8 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <FolderIcon className="h-3.5 w-3.5 text-slate-500" />
              Saved drafts
              {draftCount > 0 && (
                <span className="rounded-md bg-indigo-50 px-1.5 py-px text-[10px] font-bold tabular-nums text-indigo-700 ring-1 ring-indigo-200/70">
                  {draftCount}
                </span>
              )}
            </motion.button>
          )}
          <motion.button
            {...buttonMotion}
            type="button"
            onClick={handlePrimaryAction}
            className="btn btn-primary btn-sm inline-flex h-8 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-b from-indigo-600 to-blue-600 px-3.5 text-xs font-semibold text-white shadow-[0_1px_0_0_rgb(255_255_255/0.2)_inset,0_6px_16px_-4px_rgb(79_70_229/0.5)] transition-all duration-200 hover:from-indigo-500 hover:to-blue-500"
          >
            Start Analyzing
          </motion.button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {onOpenDrafts && (
            <button
              type="button"
              onClick={onOpenDrafts}
              className="btn btn-secondary btn-sm inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              aria-label="Open saved drafts"
            >
              <FolderIcon className="h-3.5 w-3.5 text-slate-500" />
              {draftCount > 0 && (
                <span className="rounded bg-indigo-50 px-1 text-[10px] font-bold text-indigo-700">
                  {draftCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="btn btn-ghost btn-sm px-2"
          >
            {mobileOpen ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="overflow-hidden border-t border-slate-200/75 bg-white/95 md:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Home
              </Link>
              <button
                type="button"
                onClick={() => handleSectionLink('how-it-works')}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => handleSectionLink('features')}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Features
              </button>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                About
              </Link>
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="btn btn-primary btn-md mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-600 to-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:from-indigo-500 hover:to-blue-500"
              >
                Start Analyzing
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

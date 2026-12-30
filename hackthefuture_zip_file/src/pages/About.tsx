import { Link } from 'react-router-dom';

const LIBRARIES = [
  { name: 'React & React DOM', version: '19.3.1', purpose: 'Interactive review workspace UI' },
  { name: 'React Router DOM', version: '7.18.8', purpose: 'Client-side routing (/, /review, /about)' },
  { name: 'Tailwind CSS', version: '4.3.5', purpose: 'Responsive, accessible utility styling' },
  { name: 'lucide-react', version: '1.96.0', purpose: 'Consistent stroke UI icons on the Review workspace' },
  { name: 'Zod', version: '4.6.7', purpose: 'Shared client & server schema validation' },
  { name: 'TypeScript', version: '7.1.2', purpose: 'Strict static typing across src/ and api/' },
  { name: 'Vite', version: '8.4.6', purpose: 'Frontend dev server and production bundler' },
  { name: 'Vitest', version: '5.1.2', purpose: 'Unit tests for rules, verification, and API' },
];

export function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <div className="mb-6 flex items-center justify-between">
        <Link
          to="/"
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          &larr; Back to Unblur
        </Link>
        <span className="text-xs font-medium text-slate-500">Team CodeWizards · HackTheFuture</span>
      </div>

      <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            About Unblur
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Unblur turns one vague client message into a verified, editable project brief so
            freelancers and small teams see what is confirmed, what is unclear, and what is still
            missing before quoting or promising a date.
          </p>
        </header>

        <section className="space-y-2 border-t border-slate-200 pt-5">
          <h2 className="text-base font-semibold text-slate-900">How AI is used</h2>
          <p className="text-sm leading-relaxed text-slate-700">
            When you click <strong>Analyze message</strong>, only the masked version of your text is
            sent to a single serverless endpoint (<code className="text-xs">/api/analyze</code>),
            which calls the configured LLM (Google Gemini API by default via server-side{' '}
            <code className="text-xs">LLM_API_KEY</code> and{' '}
            <code className="text-xs">LLM_MODEL</code>).
          </p>
          <p className="text-sm leading-relaxed text-slate-700">
            The model&apos;s JSON output is treated strictly as an untrusted suggestion. Pure
            TypeScript code checks its schema with Zod, verifies every quote against the masked
            text, downgrades unmatched or unsupported claims to{' '}
            <strong>Unclear (unverified)</strong>, flags conflicting dates or counts, locks
            non-confirmed brief fields to <strong>To be confirmed</strong>, and computes the
            completeness score. If the AI is unavailable, local rule-based fallback results are
            shown instead and nothing is marked Confirmed.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-200 pt-5">
          <h2 className="text-base font-semibold text-slate-900">Privacy &amp; limitations</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            <li>
              <strong>Local masking:</strong> Pattern-matched emails, phone numbers (including
              Indian <code className="text-xs">+91</code> / <code className="text-xs">9XXXXXXXXX</code>{' '}
              formats), URLs, and API keys are masked in your browser before the API call.
            </li>
            <li>
              <strong>Free-text caveat:</strong> Names, company names, and other unstructured
              personal details may <em>not</em> be caught by pattern masking. Review sensitive
              messages before analyzing.
            </li>
            <li>
              <strong>Browser-only storage:</strong> The original message and your saved drafts stay
              in your browser&apos;s <code className="text-xs">localStorage</code> under a single
              versioned key (<code className="text-xs">unblur.drafts.v1</code>). There is no
              database and no login, and you can delete drafts at any time.
            </li>
            <li>
              <strong>Human review required:</strong> Even a verified quote can be misread in
              context (for example, negation). Nothing is ever sent to a client automatically — you
              control every edit and copy action.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-slate-200 pt-5">
          <h2 className="text-base font-semibold text-slate-900">Libraries used</h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Package</th>
                  <th className="px-3 py-2 font-semibold">Version</th>
                  <th className="px-3 py-2 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {LIBRARIES.map((lib) => (
                  <tr key={lib.name}>
                    <td className="px-3 py-2 font-medium text-slate-900">{lib.name}</td>
                    <td className="px-3 py-2 font-mono">{lib.version}</td>
                    <td className="px-3 py-2">{lib.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </article>
    </div>
  );
}

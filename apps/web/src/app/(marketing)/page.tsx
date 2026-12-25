import Link from "next/link";
import { ArrowRight, BarChart3, ShieldCheck, Sparkles, Users } from "lucide-react";

const FEATURES = [
  {
    icon: BarChart3,
    title: "Real-time Business Overview",
    description:
      "Track revenue, invoices, customers, and activity from one focused command center.",
  },
  {
    icon: Users,
    title: "Multi-Workspace Ready",
    description:
      "Organize teams and entities cleanly with strict workspace isolation and role-based access.",
  },
  {
    icon: Sparkles,
    title: "AI-First Foundation",
    description:
      "Built for intelligent insights, automated workflows, and clear operational decisions.",
  },
  {
    icon: ShieldCheck,
    title: "Reliable by Design",
    description:
      "Consistent loading states, contextual empty states, and predictable error recovery across every screen.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">
      <header className="border-b border-gray-200 bg-white/90 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-xl font-bold tracking-tight">
            ◈ NUVORA
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 transition-colors duration-[var(--motion-fast)] hover:bg-gray-100"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors duration-[var(--motion-fast)] hover:bg-gray-800"
            >
              Get Started
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Modern SaaS Workspace
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Run your business operations with clarity and momentum.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base text-gray-600 sm:text-lg">
            Nuvora brings your workspace, customers, invoicing, and insights
            together in a fast, predictable, AI-first platform.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-6 py-3 text-sm font-medium text-white shadow-sm transition-colors duration-[var(--motion-fast)] hover:bg-gray-800"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-medium text-gray-700 transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
            >
              Sign In to Workspace
            </Link>
          </div>
        </section>

        <section className="border-t border-gray-100 bg-gray-50 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow duration-[var(--motion-normal)] hover:shadow-md"
                  >
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-gray-900">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-semibold text-gray-900">
                      {feature.title}
                    </h2>
                    <p className="mt-2 text-sm text-gray-600">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 bg-white py-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-gray-500 sm:px-6">
          <span>◈ NUVORA</span>
          <span>Sprint 1 Foundation</span>
        </div>
      </footer>
    </div>
  );
}

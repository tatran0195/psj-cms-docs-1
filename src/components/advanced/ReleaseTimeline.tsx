import { Sparkles, Bug, Zap, Shield } from 'lucide-react';
import type { ReleaseNoteMilestone } from '../../types';
import { cn } from '../../utils/cn';

interface ReleaseTimelineProps {
  milestones?: ReleaseNoteMilestone[];
}

const MOCK_MILESTONES: ReleaseNoteMilestone[] = [
  {
    version: 'v2.1.0',
    date: '2026-02-14',
    author: 'phamsyjackson',
    categories: {
      features: ['Added SQLite FTS5 categorized search', 'Inline image upload in editor'],
      fixes: ['Fixed sidebar tree ordering on locale switch'],
      performance: ['Reduced initial load by 34% via lazy TOC'],
      security: ['SHA-256 GC for offline releases'],
    },
  },
  {
    version: 'v2.0.0',
    date: '2026-02-01',
    author: 'ba-yuki.sato',
    categories: {
      features: ['React Router v7 framework mode integration', 'Dual-pane live editor'],
      fixes: ['Corrected diff color contrast in dark mode'],
      performance: ['Optimized WAL reader pool'],
    },
  },
  {
    version: 'v1.0.0',
    date: '2026-01-15',
    author: 'qa-minh.tran',
    categories: {
      features: ['Initial release', 'Basic Markdown rendering'],
      fixes: [],
      performance: [],
      security: ['Baseline IP scrubbing'],
    },
  },
];

export default function ReleaseTimeline({ milestones = MOCK_MILESTONES }: ReleaseTimelineProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-8">
      {milestones.map((m, i) => (
        <div key={m.version} className="relative pl-8">
          {/* Vertical line & dot */}
          <div className="absolute top-0 bottom-0 left-3 w-px bg-edge" />
          <div className="absolute top-1.5 left-0 h-3 w-3 rounded-full border-2 border-teal-500 bg-surface" />
          {i < milestones.length - 1 && <div className="absolute bottom-0 left-0 h-8 w-px bg-edge" />}

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                {m.version}
              </span>
              <span className="text-xs text-ink-muted">{m.date}</span>
              <span className="text-xs text-ink-muted">·</span>
              <span className="text-xs text-ink-muted">by {m.author}</span>
            </div>

            {m.categories.features && m.categories.features.length > 0 && (
              <CategoryBlock icon={<Sparkles className="h-3.5 w-3.5" strokeWidth={2} />} label="New Features" color="emerald" items={m.categories.features} />
            )}
            {m.categories.fixes && m.categories.fixes.length > 0 && (
              <CategoryBlock icon={<Bug className="h-3.5 w-3.5" strokeWidth={2} />} label="Bug Fixes" color="blue" items={m.categories.fixes} />
            )}
            {m.categories.performance && m.categories.performance.length > 0 && (
              <CategoryBlock icon={<Zap className="h-3.5 w-3.5" strokeWidth={2} />} label="Performance" color="amber" items={m.categories.performance} />
            )}
            {m.categories.security && m.categories.security.length > 0 && (
              <CategoryBlock icon={<Shield className="h-3.5 w-3.5" strokeWidth={2} />} label="Security" color="teal" items={m.categories.security} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryBlock({
  icon,
  label,
  color,
  items,
}: {
  icon: React.ReactNode;
  label: string;
  color: 'emerald' | 'blue' | 'amber' | 'teal';
  items: string[];
}) {
  const colorMap = {
    emerald: 'text-emerald-600 dark:text-emerald-400',
    blue: 'text-blue-600 dark:text-blue-400',
    amber: 'text-amber-600 dark:text-amber-400',
    teal: 'text-teal-600 dark:text-teal-400',
  };
  return (
    <div>
      <p className={cn('flex items-center gap-1.5 text-[11px] font-semibold', colorMap[color])}>
        {icon}
        {label}
      </p>
      <ul className="mt-1 space-y-0.5 pl-5 text-xs text-ink-muted">
        {items.map((item, i) => (
          <li key={i} className="list-disc">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
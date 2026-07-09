/* ============================================================
 * Folder icon registry — customizable Lucide icons per folder.
 *
 * - Curated set of lucide-react icons (importing the full pack
 *   would bloat the single-file bundle).
 * - Per-folder overrides persist to localStorage and survive
 *   reloads; defaults are seeded for the shipped content tree.
 * - `useFolderIcons()` gives components a reactive view of the
 *   mapping (same-tab updates via a tiny subscription store).
 * ============================================================ */

import { useSyncExternalStore } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Blocks,
  Book,
  BookOpen,
  Box,
  Cloud,
  Code2,
  Cpu,
  Database,
  FlaskConical,
  Folder,
  FolderGit2,
  GraduationCap,
  Landmark,
  Layers,
  LifeBuoy,
  Lightbulb,
  Package,
  Rocket,
  Server,
  Settings,
  Shield,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';

/** Curated, tree-shakeable icon choices for folders. */
export const FOLDER_ICON_CHOICES = {
  folder: Folder,
  rocket: Rocket,
  book: Book,
  'book-open': BookOpen,
  code: Code2,
  blocks: Blocks,
  sparkles: Sparkles,
  shield: Shield,
  database: Database,
  server: Server,
  cloud: Cloud,
  terminal: Terminal,
  cpu: Cpu,
  layers: Layers,
  package: Package,
  box: Box,
  wrench: Wrench,
  settings: Settings,
  'folder-git': FolderGit2,
  flask: FlaskConical,
  lightbulb: Lightbulb,
  'life-buoy': LifeBuoy,
  landmark: Landmark,
  'graduation-cap': GraduationCap,
} as const;

export type FolderIconName = keyof typeof FOLDER_ICON_CHOICES;

export const FOLDER_ICON_NAMES = Object.keys(FOLDER_ICON_CHOICES) as FolderIconName[];

/** Sensible defaults for the shipped content tree (path → icon). */
const DEFAULT_FOLDER_ICONS: Record<string, FolderIconName> = {
  guides: 'rocket',
  'guides/getting-started': 'graduation-cap',
  'guides/deployment': 'cloud',
  'guides/deployment/docker': 'box',
  'guides/deployment/kubernetes': 'layers',
  'api-reference': 'code',
  'api-reference/http': 'server',
  'api-reference/database': 'database',
  architecture: 'blocks',
  'architecture/storage': 'database',
  'architecture/search': 'sparkles',
  'release-notes': 'sparkles',
  troubleshooting: 'life-buoy',
  security: 'shield',
};

const LS_KEY = 'psj:sidebar:folder-icons';

function readOverrides(): Record<string, FolderIconName> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, FolderIconName>) : {};
  } catch {
    return {};
  }
}

/* ---------- tiny subscription store for same-tab reactivity ---------- */
let overrides: Record<string, FolderIconName> = readOverrides();
let snapshot: Record<string, FolderIconName> = { ...DEFAULT_FOLDER_ICONS, ...overrides };
const listeners = new Set<() => void>();

function emit() {
  snapshot = { ...DEFAULT_FOLDER_ICONS, ...overrides };
  for (const fn of listeners) fn();
}

export function setFolderIcon(path: string, icon: FolderIconName | null): void {
  if (icon === null) delete overrides[path];
  else overrides[path] = icon;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(overrides));
  } catch {
    /* quota — keep in-memory */
  }
  emit();
}

export function getFolderIconName(path: string): FolderIconName {
  return snapshot[path] ?? 'folder';
}

export function getFolderIcon(path: string): LucideIcon {
  return FOLDER_ICON_CHOICES[getFolderIconName(path)];
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function getSnapshot() {
  return snapshot;
}

/** Reactive hook — re-renders consumers whenever any folder icon changes. */
export function useFolderIcons(): Record<string, FolderIconName> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

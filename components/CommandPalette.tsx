"use client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Users,
  CheckSquare,
  Package,
  LayoutDashboard,
  Activity,
  BarChart2,
  UserCheck,
  Settings,
  CornerDownLeft,
} from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";

type Results = {
  clients: { id: string; name: string; email: string | null; company: string | null }[];
  tasks: { id: string; title: string; status: string; client: { name: string } | null }[];
  items: { id: string; name: string; sku: string | null; quantity: number; unit: string }[];
};

type Entry = {
  key: string;
  group: string;
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  href: string;
};

const PAGES: Entry[] = [
  { key: "p-dashboard", group: "Pages", icon: LayoutDashboard, title: "Dashboard", href: "/dashboard" },
  { key: "p-clients", group: "Pages", icon: Users, title: "Clients", href: "/clients" },
  { key: "p-tasks", group: "Pages", icon: CheckSquare, title: "Tasks", href: "/tasks" },
  { key: "p-inventory", group: "Pages", icon: Package, title: "Inventory", href: "/inventory" },
  { key: "p-reports", group: "Pages", icon: BarChart2, title: "Reports", href: "/reports" },
  { key: "p-activity", group: "Pages", icon: Activity, title: "Activity", href: "/activity" },
  { key: "p-team", group: "Pages", icon: UserCheck, title: "Team", href: "/team" },
  { key: "p-settings", group: "Pages", icon: Settings, title: "Settings", href: "/settings" },
];

const STATUS_LABELS: Record<string, string> = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" };

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(query, 200);

  // Global ⌘K / Ctrl+K listener
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Let the sidebar (or anything else) open the palette
  useEffect(() => {
    const openPalette = () => setOpen(true);
    window.addEventListener("open-command-palette", openPalette);
    return () => window.removeEventListener("open-command-palette", openPalette);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults(null);
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setResults(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setResults(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [debouncedQuery]);

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const pages = q
      ? PAGES.filter((p) => p.title.toLowerCase().includes(q))
      : PAGES;

    if (!results) return pages;

    const clientEntries: Entry[] = results.clients.map((c) => ({
      key: `c-${c.id}`,
      group: "Clients",
      icon: Users,
      title: c.name,
      subtitle: c.company ?? c.email ?? undefined,
      href: `/clients/${c.id}`,
    }));
    const taskEntries: Entry[] = results.tasks.map((t) => ({
      key: `t-${t.id}`,
      group: "Tasks",
      icon: CheckSquare,
      title: t.title,
      subtitle: [STATUS_LABELS[t.status] ?? t.status, t.client?.name].filter(Boolean).join(" · "),
      href: "/tasks",
    }));
    const itemEntries: Entry[] = results.items.map((i) => ({
      key: `i-${i.id}`,
      group: "Inventory",
      icon: Package,
      title: i.name,
      subtitle: [i.sku, `${i.quantity} ${i.unit}`].filter(Boolean).join(" · "),
      href: `/inventory/${i.id}`,
    }));

    return [...clientEntries, ...taskEntries, ...itemEntries, ...pages];
  }, [query, results]);

  useEffect(() => { setActiveIndex(0); }, [entries.length, debouncedQuery]);

  const select = useCallback(
    (entry: Entry) => {
      setOpen(false);
      router.push(entry.href);
    },
    [router]
  );

  function onInputKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, entries.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && entries[activeIndex]) {
      e.preventDefault();
      select(entries[activeIndex]);
    }
  }

  // Keep the active row visible while arrowing through results
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  let lastGroup = "";

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[60] flex items-start justify-center pt-[15vh] p-4"
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
    >
      <div className="bg-white rounded-xl border border-gray-200 w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 border-b border-gray-100">
          <Search size={16} className="text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search clients, tasks, inventory..."
            className="w-full py-3.5 text-sm focus:outline-none placeholder:text-gray-400"
          />
          <kbd className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5 shrink-0">ESC</kbd>
        </div>

        <div ref={listRef} className="max-h-[50vh] overflow-y-auto py-2">
          {entries.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-8">No results for &ldquo;{query}&rdquo;</p>
          )}
          {entries.map((entry, index) => {
            const showGroup = entry.group !== lastGroup;
            lastGroup = entry.group;
            const Icon = entry.icon;
            const active = index === activeIndex;
            return (
              <div key={entry.key}>
                {showGroup && (
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-4 pt-2 pb-1">
                    {entry.group}
                  </p>
                )}
                <button
                  data-index={index}
                  onClick={() => select(entry)}
                  onMouseMove={() => setActiveIndex(index)}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-left transition-colors ${
                    active ? "bg-blue-50" : ""
                  }`}
                >
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${active ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-500"}`}>
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm truncate ${active ? "text-blue-700 font-medium" : "text-gray-800"}`}>{entry.title}</span>
                    {entry.subtitle && <span className="block text-xs text-gray-400 truncate">{entry.subtitle}</span>}
                  </span>
                  {active && <CornerDownLeft size={13} className="text-blue-400 shrink-0" />}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 px-4 py-2 border-t border-gray-100 bg-gray-50 text-[11px] text-gray-400">
          <span className="flex items-center gap-1"><kbd className="border border-gray-200 bg-white rounded px-1">↑↓</kbd> navigate</span>
          <span className="flex items-center gap-1"><kbd className="border border-gray-200 bg-white rounded px-1">↵</kbd> open</span>
          <span className="flex items-center gap-1"><kbd className="border border-gray-200 bg-white rounded px-1">esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

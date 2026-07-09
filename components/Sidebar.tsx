"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Activity,
  Settings,
  LogOut,
  Package,
  UserCheck,
  BarChart2,
  Search,
} from "lucide-react";

const nav = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Inventory", href: "/inventory", icon: Package },
  { label: "Reports", href: "/reports", icon: BarChart2 },
  { label: "Activity", href: "/activity", icon: Activity },
  { label: "Team", href: "/team", icon: UserCheck },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [lowStockCount, setLowStockCount] = useState(0);

  useEffect(() => {
    fetch("/api/inventory?lowStock=true&limit=100")
      .then((r) => r.json())
      .then((d) => setLowStockCount(d.total ?? 0))
      .catch(() => {});
  }, [pathname]);

  return (
    <aside className="w-60 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0 shrink-0">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-gray-100 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
          <span className="text-white text-xs font-bold">C</span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{session?.user.companyName ?? "CRM"}</p>
          <p className="text-xs text-gray-400">Workspace</p>
        </div>
      </div>

      {/* Search trigger */}
      <div className="px-3 pt-3">
        <button
          onClick={() => window.dispatchEvent(new Event("open-command-palette"))}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-400 border border-gray-200 hover:border-gray-300 hover:text-gray-600 transition-colors"
        >
          <Search size={14} />
          <span>Search...</span>
          <kbd className="ml-auto text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">⌘K</kbd>
        </button>
      </div>

      {/* Main nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          const isInventory = href === "/inventory";
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <Icon size={16} strokeWidth={active ? 2.5 : 2} />
              {label}
              {isInventory && lowStockCount > 0 && (
                <span className="ml-auto text-xs bg-amber-500 text-white px-1.5 py-0.5 rounded-full font-medium leading-none">
                  {lowStockCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-3 space-y-0.5 border-t border-gray-100 pt-3">
        <Link
          href="/settings"
          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
            pathname === "/settings"
              ? "bg-blue-50 text-blue-700 font-medium"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          }`}
        >
          <Settings size={16} />
          Settings
        </Link>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors w-full text-left"
        >
          <LogOut size={16} />
          Sign out
        </button>
        <p className="text-xs text-gray-400 px-3 pt-1 truncate">{session?.user.email}</p>
      </div>
    </aside>
  );
}

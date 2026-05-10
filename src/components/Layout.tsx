import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import {
  CalendarDays,
  ListChecks,
  CheckCircle2,
  BarChart3,
  Menu,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRole } from "@/lib/role-context";
import type { Role } from "@/lib/role-context";

const NAV_ITEMS = [
  { label: "Calendar", icon: CalendarDays, to: "/" },
  { label: "Today's Tasks", icon: ListChecks, to: "/day/today" },
  { label: "Approvals", icon: CheckCircle2, to: "/approvals" },
  { label: "KPIs", icon: BarChart3, to: "/kpis" },
] as const;

const ROUTE_TITLES: Record<string, string> = {
  "/": "Calendar Dashboard",
  "/approvals": "Approvals",
  "/kpis": "KPI Dashboard",
};

function usePageTitle(): string {
  const { pathname } = useLocation();
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.startsWith("/day/")) return "Today's Tasks";
  if (pathname.startsWith("/task/")) return "Task Completion";
  return "";
}

const ROLES: Role[] = ["Operator", "Supervisor", "Manager", "Quality"];

// ── Shared sidebar body ───────────────────────────────────────────────────────

function SidebarBody({ onNavClick }: { onNavClick?: () => void }) {
  const { role, setRole } = useRole();
  return (
    <>
      {/* Brand */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-slate-700">
        <div
          className="w-2 h-6 rounded-full shrink-0"
          style={{ backgroundColor: "#44C8F5" }}
        />
        <span className="font-semibold text-sm tracking-wide text-slate-100">
          Cleaning Log
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map(({ label, icon: Icon, to }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            onClick={onNavClick}
            className={({ isActive }) =>
              [
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-100",
              ].join(" ")
            }
          >
            <Icon size={16} className="shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Role switcher */}
      <div className="px-3 py-4 border-t border-slate-700 space-y-1.5">
        <span className="px-1 text-xs font-medium text-slate-500 uppercase tracking-widest">
          Role
        </span>
        <Select value={role} onValueChange={(v) => setRole(v as Role)}>
          <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-100 text-sm focus:ring-0 focus:ring-offset-0 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            {ROLES.map((r) => (
              <SelectItem
                key={r}
                value={r}
                className="text-slate-100 focus:bg-slate-700 focus:text-white"
              >
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

// ── Layout ────────────────────────────────────────────────────────────────────

export default function Layout() {
  const pageTitle = usePageTitle();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <>
      <div className="flex h-screen overflow-hidden">
        {/* ── Desktop sidebar (hidden on mobile) ── */}
        <aside
          className="hidden md:flex flex-col w-60 shrink-0 bg-slate-900 text-slate-100"
          style={{ borderRight: "1px solid #1e293b" }}
        >
          <SidebarBody />
        </aside>

        {/* ── Mobile sidebar Sheet ── */}
        <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
          <SheetContent
            side="left"
            className="p-0 w-60 bg-slate-900 text-slate-100 border-r-slate-700 flex flex-col [&>button]:text-slate-400 [&>button:hover]:text-slate-100"
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarBody onNavClick={() => setMobileSidebarOpen(false)} />
          </SheetContent>
        </Sheet>

        {/* ── Main column ── */}
        <div className="flex flex-col flex-1 overflow-hidden bg-slate-50 min-w-0">
          {/* Top bar */}
          <header className="flex items-center justify-between px-4 md:px-6 h-14 bg-white border-b border-slate-200 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {/* Mobile menu button */}
              <button
                aria-label="Open menu"
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-semibold text-slate-700 truncate">
                {pageTitle}
              </span>
              {/* DEMO pill */}
              <span className="shrink-0 inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 leading-none">
                DEMO
              </span>
            </div>
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarFallback
                className="text-xs font-semibold text-white"
                style={{ backgroundColor: "#00A0E4" }}
              >
                SK
              </AvatarFallback>
            </Avatar>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
      <Toaster />
    </>
  );
}

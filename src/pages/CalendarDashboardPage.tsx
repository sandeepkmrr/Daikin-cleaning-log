import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  format,
  addMonths,
  subMonths,
  getYear,
  getMonth,
} from "date-fns";
import {
  CheckCircle2,
  AlertTriangle,
  Flag,
  Clock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getTasksByMonth,
  getKpiSummary,
  getPendingApprovalTasks,
  type Task,
  type TaskStatus,
} from "@/lib/mock-data";

// ── Loading skeleton ──────────────────────────────────────────────────────────

function CalendarSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="border-l-4 border-l-slate-200">
            <CardContent className="flex items-center gap-4 p-5">
              <Skeleton className="h-8 w-8 rounded-full shrink-0" />
              <div className="min-w-0 space-y-2">
                <Skeleton className="h-6 w-14" />
                <Skeleton className="h-3.5 w-24" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-5 w-5 rounded" />
        </div>
        <div className="grid grid-cols-7 border-b bg-slate-50">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="py-2 flex justify-center">
              <Skeleton className="h-3 w-8" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 border-l border-t">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="min-h-[100px] border-r border-b p-1.5 space-y-1.5">
              <Skeleton className="h-5 w-5 rounded-full" />
              {i % 3 === 0 && <Skeleton className="h-4 w-full" />}
              {i % 5 === 0 && <Skeleton className="h-4 w-3/4" />}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ── Status → pill style ────────────────────────────────────────────────────────

const PILL: Record<TaskStatus, string> = {
  completed:        "bg-green-100  text-green-800  border border-green-200",
  approved:         "bg-green-100  text-green-800  border border-green-200",
  pending_approval: "bg-amber-100  text-amber-800  border border-amber-200",
  scheduled:        "bg-amber-100  text-amber-800  border border-amber-200",
  in_progress:      "bg-sky-100    text-sky-800    border border-sky-200",
  overdue:          "bg-red-100    text-red-800    border border-red-200",
  escalated:        "bg-red-100    text-red-800    border border-red-200",
  flagged:          "bg-purple-100 text-purple-800 border border-purple-200",
};

// ── KPI tile ──────────────────────────────────────────────────────────────────

type KpiTileProps = {
  label: string;
  value: string | number;
  Icon: React.ComponentType<{ className?: string }>;
  borderCls: string;
  iconCls: string;
};

function KpiTile({ label, value, Icon, borderCls, iconCls }: KpiTileProps) {
  return (
    <Card className={`border-l-4 ${borderCls}`}>
      <CardContent className="flex items-center gap-4 p-5">
        <Icon className={`h-8 w-8 shrink-0 ${iconCls}`} />
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-none tabular-nums">{value}</p>
          <p className="mt-1 text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Day-of-week header labels ─────────────────────────────────────────────────

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

// ── Day cell ──────────────────────────────────────────────────────────────────

type DayCellProps = {
  day: Date;
  inMonth: boolean;
  tasks: Task[];
  onClick: () => void;
};

function DayCell({ day, inMonth, tasks, onClick }: DayCellProps) {
  const today = isToday(day);
  const dateLabel = format(day, "d");
  const visible = tasks.slice(0, 3);
  const overflow = tasks.length - 3;

  return (
    <div
      onClick={inMonth ? onClick : undefined}
      className={[
        "min-h-[100px] border-r border-b p-1.5 flex flex-col gap-[3px] transition-colors select-none",
        inMonth
          ? "bg-white cursor-pointer hover:bg-slate-50"
          : "bg-slate-50/60 cursor-default",
        today ? "ring-2 ring-inset ring-primary" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Day number bubble */}
      <span
        className={[
          "self-start text-[11px] font-semibold h-5 w-5 rounded-full flex items-center justify-center mb-0.5 leading-none",
          today
            ? "bg-primary text-white"
            : inMonth
            ? "text-slate-700"
            : "text-slate-300",
        ].join(" ")}
      >
        {dateLabel}
      </span>

      {/* Task pills */}
      {visible.map((t) => (
        <span
          key={t.id}
          title={t.tankName}
          className={[
            "block truncate rounded px-1.5 py-[2px]",
            "text-[10px] md:text-[11px] font-medium leading-snug",
            PILL[t.status],
          ].join(" ")}
        >
          {t.tankName}
        </span>
      ))}

      {overflow > 0 && (
        <span className="pl-0.5 text-[10px] text-slate-400">
          +{overflow} more
        </span>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CalendarDashboardPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(t);
  }, []);

  // cursor always points to the 1st of the displayed month
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));

  const kpi = getKpiSummary();
  const pendingCount = getPendingApprovalTasks().length;

  // Build a date-string → tasks map for the displayed month
  const taskDateMap = useMemo(() => {
    const tasks = getTasksByMonth(getYear(cursor), getMonth(cursor) + 1);
    const map: Record<string, Task[]> = {};
    for (const t of tasks) {
      (map[t.scheduledDate] ??= []).push(t);
    }
    return map;
  }, [cursor]);

  // All calendar day slots (incl. leading/trailing days to fill the grid)
  const calDays = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(cursor)),
        end: endOfWeek(endOfMonth(cursor)),
      }),
    [cursor]
  );

  if (loading) return <CalendarSkeleton />;

  function prevMonth() {
    setCursor((d) => startOfMonth(subMonths(d, 1)));
  }
  function nextMonth() {
    setCursor((d) => startOfMonth(addMonths(d, 1)));
  }

  return (
    <div className="p-6 space-y-6">
      {/* ── KPI strip ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiTile
          label="Completion Rate"
          value={`${kpi.completionRate}%`}
          Icon={CheckCircle2}
          borderCls="border-l-green-500"
          iconCls="text-green-500"
        />
        <KpiTile
          label="Overdue"
          value={kpi.overdueCount}
          Icon={AlertTriangle}
          borderCls="border-l-red-500"
          iconCls="text-red-500"
        />
        <KpiTile
          label="Flagged"
          value={kpi.flaggedCount}
          Icon={Flag}
          borderCls="border-l-amber-500"
          iconCls="text-amber-500"
        />
        <KpiTile
          label="Pending Approval"
          value={pendingCount}
          Icon={Clock}
          borderCls="border-l-blue-500"
          iconCls="text-blue-500"
        />
      </div>

      {/* ── Calendar ───────────────────────────────────────────────────────── */}
      <Card className="overflow-hidden">
        {/* Month navigation */}
        <div className="flex items-center justify-between border-b px-5 py-3">
          <button
            aria-label="Previous month"
            onClick={prevMonth}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <h2 className="text-sm font-semibold text-slate-800 tracking-wide">
            {format(cursor, "MMMM yyyy")}
          </h2>

          <button
            aria-label="Next month"
            onClick={nextMonth}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 border-b bg-slate-50">
          {DOW.map((d) => (
            <div
              key={d}
              className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid — border-l and border-t on the wrapper close the grid */}
        <div className="grid grid-cols-7 border-l border-t">
          {calDays.map((day) => {
            const dateStr = format(day, "yyyy-MM-dd");
            const inMonth = isSameMonth(day, cursor);
            return (
              <DayCell
                key={dateStr}
                day={day}
                inMonth={inMonth}
                tasks={inMonth ? (taskDateMap[dateStr] ?? []) : []}
                onClick={() => navigate(`/day/${dateStr}`)}
              />
            );
          })}
        </div>
      </Card>
    </div>
  );
}

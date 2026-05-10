import { useState, useEffect, useMemo } from "react";
import type { ComponentType } from "react";
import { format, parseISO } from "date-fns";
import { Download, CheckCircle2, AlertTriangle, Flag, Clock } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  getKpiSummary,
  getPendingApprovalTasks,
  TASKS,
  type Task,
  type TaskStatus,
} from "@/lib/mock-data";

// ── Types ──────────────────────────────────────────────────────────────────────

type DateRange = "week" | "month" | "30days" | "quarter";

const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: "week",    label: "This week"    },
  { value: "month",   label: "This month"   },
  { value: "30days",  label: "Last 30 days" },
  { value: "quarter", label: "This quarter" },
];

// Scale factor makes numbers "change" believably with range selection
const RANGE_SCALE: Record<DateRange, number> = {
  week:    0.25,
  month:   1,
  "30days": 1.08,
  quarter: 3.1,
};

// ── Status display (shared palette) ───────────────────────────────────────────

const STATUS_LABEL: Record<TaskStatus, string> = {
  completed:        "Completed",
  approved:         "Approved",
  pending_approval: "Pending Approval",
  scheduled:        "Scheduled",
  in_progress:      "In Progress",
  overdue:          "Overdue",
  escalated:        "Escalated",
  flagged:          "Flagged",
};

const STATUS_BADGE_CLS: Record<TaskStatus, string> = {
  completed:        "bg-green-100  text-green-800  border-green-200",
  approved:         "bg-green-100  text-green-800  border-green-200",
  pending_approval: "bg-amber-100  text-amber-800  border-amber-200",
  scheduled:        "bg-amber-100  text-amber-800  border-amber-200",
  in_progress:      "bg-sky-100    text-sky-800    border-sky-200",
  overdue:          "bg-red-100    text-red-800    border-red-200",
  escalated:        "bg-red-100    text-red-800    border-red-200",
  flagged:          "bg-purple-100 text-purple-800 border-purple-200",
};

// ── Static derived data (not range-sensitive) ──────────────────────────────────

function computeLineData() {
  const map: Record<string, { completed: number; overdue: number }> = {};
  TASKS.forEach((t) => {
    if (!map[t.line]) map[t.line] = { completed: 0, overdue: 0 };
    if (t.status === "completed" || t.status === "approved") map[t.line].completed++;
    if (t.status === "overdue") map[t.line].overdue++;
  });
  return Object.entries(map)
    .map(([name, vals]) => ({ name, ...vals }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getRecentEscalations(): Task[] {
  return TASKS.filter(
    (t) => t.status === "escalated" || t.status === "flagged"
  )
    .sort((a, b) =>
      (b.completedAt ?? b.scheduledDate).localeCompare(
        a.completedAt ?? a.scheduledDate
      )
    )
    .slice(0, 5);
}

const LINE_DATA     = computeLineData();
const ESCALATIONS   = getRecentEscalations();

// ── Sparkline SVG ─────────────────────────────────────────────────────────────

const SPARK_DATA: Record<string, number[]> = {
  completion: [68, 71, 70, 73, 72, 75, 78, 54],
  overdue:    [8,  7,  9,  6,  8,  5,  6,  5 ],
  flagged:    [10, 12, 9,  13, 11, 14, 12, 12],
  pending:    [7,  6,  8,  7,  5,  6,  7,  5 ],
};

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const W = 72, H = 32, PAD = 3;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * W;
    const y = H - PAD - ((p - min) / range) * (H - PAD * 2);
    return [x.toFixed(1), y.toFixed(1)] as const;
  });

  const polyPts = coords.map(([x, y]) => `${x},${y}`).join(" ");
  const [lx, ly] = coords[coords.length - 1];

  return (
    <svg width={W} height={H} aria-hidden="true" className="shrink-0">
      <polyline
        points={polyPts}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.85}
      />
      <circle cx={lx} cy={ly} r={3} fill={color} />
    </svg>
  );
}

// ── KPI card (large) ──────────────────────────────────────────────────────────

type KpiCardProps = {
  label: string;
  value: string | number;
  delta: string;
  positive: boolean;
  sparkKey: string;
  Icon: ComponentType<{ className?: string }>;
  borderCls: string;
  accentHex: string;
  iconCls: string;
};

function KpiCardLarge({
  label, value, delta, positive,
  sparkKey, Icon, borderCls, accentHex, iconCls,
}: KpiCardProps) {
  return (
    <Card className={`border-l-4 ${borderCls}`}>
      <CardContent className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-3xl font-bold tabular-nums text-slate-800 leading-none">
              {value}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">{label}</p>
          </div>
          <Icon className={`h-9 w-9 shrink-0 ${iconCls}`} />
        </div>
        <div className="flex items-center justify-between">
          <span
            className={`text-xs font-semibold ${
              positive ? "text-green-600" : "text-red-500"
            }`}
          >
            {delta} vs prev period
          </span>
          <Sparkline points={SPARK_DATA[sparkKey]} color={accentHex} />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function KpiDashboardSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-36 rounded-md" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6 space-y-3">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-8 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-48" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-52 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function KpiDashboardPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>("month");

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(t);
  }, []);

  // Scale KPI values to match the selected date range
  const kpi = useMemo(() => {
    const base = getKpiSummary();
    const s    = RANGE_SCALE[dateRange];
    return {
      completionRate: Math.min(
        100,
        Math.round(base.completionRate + (s > 1 ? 3 : s < 1 ? -10 : 0))
      ),
      overdueCount:  Math.max(0, Math.round(base.overdueCount  * s)),
      flaggedCount:  Math.max(0, Math.round(base.flaggedCount   * s)),
      pendingCount:  Math.max(0, Math.round(getPendingApprovalTasks().length * s)),
      recurringIssueTanks: base.recurringIssueTanks.map((t) => ({
        ...t,
        count: Math.max(1, Math.round(t.count * s)),
      })),
    };
  }, [dateRange]);

  function handleExport() {
    console.log("Export triggered");
    toast({
      title: "Export started",
      description: "Your file will be ready in a moment.",
    });
  }

  if (loading) return <KpiDashboardSkeleton />;

  return (
    <div className="p-6 space-y-6">
      {/* ── Page header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-800">KPI Dashboard</h1>
        <div className="flex items-center gap-3">
          <Select
            value={dateRange}
            onValueChange={(v) => setDateRange(v as DateRange)}
          >
            <SelectTrigger className="h-9 w-40 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_RANGES.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" />
            Export to Excel
          </Button>
        </div>
      </div>

      {/* ── KPI cards ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCardLarge
          label="Completion Rate"
          value={`${kpi.completionRate}%`}
          delta="+3%"
          positive
          sparkKey="completion"
          Icon={CheckCircle2}
          borderCls="border-l-green-500"
          accentHex="#22c55e"
          iconCls="text-green-500"
        />
        <KpiCardLarge
          label="Overdue Tasks"
          value={kpi.overdueCount}
          delta="-2"
          positive
          sparkKey="overdue"
          Icon={AlertTriangle}
          borderCls="border-l-red-500"
          accentHex="#ef4444"
          iconCls="text-red-500"
        />
        <KpiCardLarge
          label="Flagged Items"
          value={kpi.flaggedCount}
          delta="+1"
          positive={false}
          sparkKey="flagged"
          Icon={Flag}
          borderCls="border-l-amber-500"
          accentHex="#f59e0b"
          iconCls="text-amber-500"
        />
        <KpiCardLarge
          label="Pending Approval"
          value={kpi.pendingCount}
          delta="−1"
          positive
          sparkKey="pending"
          Icon={Clock}
          borderCls="border-l-blue-500"
          accentHex="#00A0E4"
          iconCls="text-blue-500"
        />
      </div>

      {/* ── Charts row ───────────────────────────────────────────────────────── */}
      <div className="grid gap-6 md:grid-cols-2">

        {/* Completion by Line */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold text-slate-700">
              Completion by Line
            </CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="px-2 pt-4 pb-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={LINE_DATA}
                margin={{ top: 4, right: 16, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#00A0E4"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="overdue"
                  name="Overdue"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Recurring Issue Tanks */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold text-slate-700">
              Top 5 Recurring-Issue Tanks
            </CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="px-2 pt-4 pb-4">
            {kpi.recurringIssueTanks.length === 0 ? (
              <div className="flex h-52 items-center justify-center text-sm text-slate-400">
                No recurring issues in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  layout="vertical"
                  data={kpi.recurringIssueTanks.slice(0, 5)}
                  margin={{ top: 0, right: 24, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="tankName"
                    width={148}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name="Issues"
                    fill="#f59e0b"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Recent Escalations ───────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-sm font-semibold text-slate-700">
            Recent Escalations
          </CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="p-0">
          {ESCALATIONS.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No escalations to show.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Tank", "Escalated Date", "Supervisor", "Status"].map((h) => (
                    <TableHead
                      key={h}
                      className="text-xs font-semibold text-slate-500"
                    >
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {ESCALATIONS.map((t: Task) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium text-slate-800">
                      {t.tankName}
                    </TableCell>
                    <TableCell className="text-slate-500">
                      {format(
                        parseISO(t.completedAt ?? t.scheduledDate),
                        "MMM d, yyyy"
                      )}
                    </TableCell>
                    <TableCell className="text-slate-500">{t.supervisor}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-semibold ${STATUS_BADGE_CLS[t.status]}`}
                      >
                        {STATUS_LABEL[t.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

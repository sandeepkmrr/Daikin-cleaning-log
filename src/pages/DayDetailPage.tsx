import { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Camera, Flag, CalendarX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getTasksByDate, type Task, type TaskStatus } from "@/lib/mock-data";

// ── Status display metadata ────────────────────────────────────────────────────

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

// Matches the calendar pill palette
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

// Priority order for section rendering
const GROUP_ORDER: TaskStatus[] = [
  "overdue",
  "escalated",
  "flagged",
  "pending_approval",
  "in_progress",
  "scheduled",
  "completed",
  "approved",
];

// ── Filter chip config ─────────────────────────────────────────────────────────

const FILTER_CHIPS = [
  { label: "All",              value: "All"              },
  { label: "Scheduled",        value: "scheduled"        },
  { label: "Completed",        value: "completed"        },
  { label: "Pending Approval", value: "pending_approval" },
  { label: "Flagged",          value: "flagged"          },
  { label: "Overdue",          value: "overdue"          },
] as const;

type FilterValue = (typeof FILTER_CHIPS)[number]["value"];

// ── Task card ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  return (
    <Card
      onClick={onClick}
      className="cursor-pointer hover:shadow-md transition-shadow duration-150"
    >
      <CardContent className="flex items-center gap-3 p-3">
        {/* Thumbnail */}
        {task.afterPhotoUrl ? (
          <img
            src={task.afterPhotoUrl}
            alt={`${task.tankName} after clean`}
            className="h-14 w-14 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-slate-200">
            <Camera className="h-5 w-5 text-slate-400" />
          </div>
        )}

        {/* Task info */}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-800 text-sm">
            {task.tankName}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {task.line} · {task.area}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{task.assignedOperator}</p>
        </div>

        {/* Status + flag */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <Badge
            variant="outline"
            className={`text-[11px] font-medium ${STATUS_BADGE_CLS[task.status]}`}
          >
            {STATUS_LABEL[task.status]}
          </Badge>
          {task.isFlagged && (
            <Flag className="h-3.5 w-3.5 text-red-500" aria-label="Flagged" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
      <CalendarX className="h-10 w-10" />
      <p className="text-sm font-medium">No tasks for this filter</p>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DayDetailPage() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();

  const [activeFilter, setActiveFilter] = useState<FilterValue>("All");

  // Resolve "today" → actual ISO date string
  const resolvedDate = useMemo(() => {
    if (!date || date === "today") return format(new Date(), "yyyy-MM-dd");
    return date;
  }, [date]);

  const formattedDate = useMemo(
    () => format(parseISO(resolvedDate), "EEEE, MMMM d, yyyy"),
    [resolvedDate]
  );

  // All tasks for this day
  const allTasks = useMemo(() => getTasksByDate(resolvedDate), [resolvedDate]);

  // Filtered task list
  const filteredTasks = useMemo(
    () =>
      activeFilter === "All"
        ? allTasks
        : allTasks.filter((t) => t.status === activeFilter),
    [allTasks, activeFilter]
  );

  // Group filtered tasks by status in priority order
  const groups = useMemo(() => {
    const map: Partial<Record<TaskStatus, Task[]>> = {};
    for (const t of filteredTasks) {
      (map[t.status] ??= []).push(t);
    }
    return GROUP_ORDER.flatMap((status) => {
      const tasks = map[status];
      return tasks?.length ? [{ status, tasks }] : [];
    });
  }, [filteredTasks]);

  return (
    <div className="p-6 space-y-5">
      {/* ── In-page header ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <button
          aria-label="Back to calendar"
          onClick={() => navigate("/")}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-lg font-semibold text-slate-800 leading-tight">
            Tasks for {formattedDate}
          </h1>
          <p className="text-xs text-slate-400">
            {allTasks.length} task{allTasks.length !== 1 ? "s" : ""} scheduled
          </p>
        </div>
      </div>

      {/* ── Filter chips ────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2">
        {FILTER_CHIPS.map(({ label, value }) => {
          const isActive = activeFilter === value;
          return (
            <button
              key={value}
              onClick={() => setActiveFilter(value)}
              className={[
                "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                isActive
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-slate-600 border-slate-300 hover:border-slate-400 hover:text-slate-800",
              ].join(" ")}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ── Task groups ─────────────────────────────────────────────────────── */}
      {groups.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-6">
          {groups.map(({ status, tasks }) => (
            <section key={status}>
              <h2 className="mb-2 text-sm font-semibold text-slate-500 uppercase tracking-wide">
                {STATUS_LABEL[status]}{" "}
                <span className="text-slate-400 font-normal normal-case">
                  ({tasks.length})
                </span>
              </h2>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onClick={() => navigate(`/task/${task.id}`)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

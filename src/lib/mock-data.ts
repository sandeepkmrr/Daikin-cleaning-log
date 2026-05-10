import {
  addDays,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfMonth,
  endOfMonth,
} from "date-fns";

// ── Type definitions ───────────────────────────────────────────────────────────

export type TaskStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "pending_approval"
  | "approved"
  | "flagged"
  | "escalated"
  | "overdue";

export type Task = {
  id: string;
  tankId: string;
  tankName: string;
  line: string;
  area: string;
  assignedOperator: string;
  supervisor: string;
  /** yyyy-MM-dd */
  scheduledDate: string;
  /** full ISO timestamp */
  completedAt?: string;
  status: TaskStatus;
  comments?: string;
  findings?: string;
  isFlagged: boolean;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  frequency: "weekly" | "biweekly" | "monthly" | "on_demand";
};

export type User = {
  id: string;
  name: string;
  role: "Operator" | "Supervisor" | "Manager" | "Quality";
  email: string;
};

export type Tank = {
  id: string;
  name: string;
  line: string;
  area: string;
};

// ── Static reference data ──────────────────────────────────────────────────────

export const TANKS: Tank[] = [
  { id: "t1", name: "Waste Stream Tank 2",  line: "Line A", area: "Wash 1" },
  { id: "t2", name: "Pre-Treat Tank 4",     line: "Line A", area: "Wash 2" },
  { id: "t3", name: "Final Rinse Tank 6",   line: "Line A", area: "Wash 3" },
  { id: "t4", name: "Waste Stream Tank 1",  line: "Line B", area: "Wash 1" },
  { id: "t5", name: "Pre-Treat Tank 3",     line: "Line B", area: "Wash 2" },
  { id: "t6", name: "DI Water Tank 5",      line: "Line B", area: "Wash 3" },
];

export const USERS: User[] = [
  { id: "u1", name: "Carlos Mendez", role: "Operator",    email: "cmendez@daikin.local"  },
  { id: "u2", name: "Priya Nair",    role: "Operator",    email: "pnair@daikin.local"    },
  { id: "u3", name: "James Okafor", role: "Operator",    email: "jokafor@daikin.local"  },
  { id: "u4", name: "Yuki Tanaka",  role: "Operator",    email: "ytanaka@daikin.local"  },
  { id: "u5", name: "Sofia Reyes",  role: "Supervisor",  email: "sreyes@daikin.local"   },
  { id: "u6", name: "David Kim",    role: "Supervisor",  email: "dkim@daikin.local"     },
  { id: "u7", name: "Rachel Nguyen",role: "Manager",     email: "rnguyen@daikin.local"  },
  { id: "u8", name: "Marcus Webb",  role: "Quality",     email: "mwebb@daikin.local"    },
];

// ── Internal helpers ───────────────────────────────────────────────────────────

const TODAY = new Date();

function ymd(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function iso(d: Date): string {
  return d.toISOString();
}

/** Completed timestamp = same day as scheduled date, mid-morning to mid-afternoon */
function completedAt(scheduledDate: string, hourOffset = 0): string {
  const d = parseISO(scheduledDate);
  d.setHours(9 + (hourOffset % 7), 15 + (hourOffset % 45));
  return iso(d);
}

function photo(seed: string, kind: "before" | "after"): string {
  return `https://picsum.photos/seed/${seed}-${kind}/600/400`;
}

const FREQUENCIES: Task["frequency"][] = [
  "weekly", "biweekly", "monthly", "on_demand",
];

const FINDINGS_POOL = [
  "Residue buildup detected on inlet strainer — manual scrub applied.",
  "pH drift observed; chemical dosing adjusted and re-tested.",
  "Cloudiness in rinse water; nozzles flushed and cleared.",
  "Minor sediment layer on tank floor; full drain and rinse required.",
  "Corrosion spots on baffle wall — maintenance ticket raised.",
  "Oil sheen visible on surface; absorbent pad deployed and removed.",
  "Sensor probe fouled; replaced and recalibrated in place.",
];

const COMMENTS_POOL = [
  "Completed per SOP-CL-04. No abnormalities.",
  "Tank drained, scrubbed, and refilled to spec.",
  "All parameters within acceptable range post-clean.",
  "Operator noted slight discoloration; flagged for review.",
  "Cleaning extended by 20 min due to stubborn deposits.",
  "pH and conductivity verified before sign-off.",
  "Photos taken before and after; submitted to supervisor.",
];

// ── Task generation ────────────────────────────────────────────────────────────
//
// 50 tasks, status mix:
//   completed        20 (40%)
//   approved          7 (14%)
//   pending_approval  5 (10%)
//   overdue           5 (10%)
//   flagged           5 (10%)
//   escalated         3  (6%)
//   scheduled         5 (10%)
//
// ~20% of completed+approved have findings & isFlagged = true.

type Seed = {
  offset: number;        // days from today (negative = past, positive = future)
  status: TaskStatus;
  tankIdx: number;       // 0-5
  opIdx: number;         // 0-3 (operators)
  supIdx: 0 | 1;         // 0 = Sofia, 1 = David
  freqIdx: number;       // 0-3
  withPhotos?: boolean;
  withFindings?: boolean;
  findingsIdx?: number;
  commentsIdx?: number;
};

const SEEDS: Seed[] = [
  // ── completed (20) ──────────────────────────────────────────────────────────
  { offset: -30, status: "completed", tankIdx: 0, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, commentsIdx: 0 },
  { offset: -28, status: "completed", tankIdx: 1, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 1 },
  { offset: -26, status: "completed", tankIdx: 2, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 2 },
  { offset: -24, status: "completed", tankIdx: 3, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 3, withFindings: true, findingsIdx: 0 },
  { offset: -22, status: "completed", tankIdx: 4, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, commentsIdx: 4 },
  { offset: -20, status: "completed", tankIdx: 5, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 5 },
  { offset: -18, status: "completed", tankIdx: 0, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 6 },
  { offset: -16, status: "completed", tankIdx: 1, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 0, withFindings: true, findingsIdx: 1 },
  { offset: -14, status: "completed", tankIdx: 2, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, commentsIdx: 1 },
  { offset: -12, status: "completed", tankIdx: 3, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: false, commentsIdx: 2 },
  { offset: -10, status: "completed", tankIdx: 4, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 3 },
  { offset: -9,  status: "completed", tankIdx: 5, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 4 },
  { offset: -8,  status: "completed", tankIdx: 0, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: false, commentsIdx: 5 },
  { offset: -7,  status: "completed", tankIdx: 1, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 6, withFindings: true, findingsIdx: 2 },
  { offset: -6,  status: "completed", tankIdx: 2, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 0 },
  { offset: -5,  status: "completed", tankIdx: 3, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 1 },
  { offset: -4,  status: "completed", tankIdx: 4, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: false, commentsIdx: 2 },
  { offset: -3,  status: "completed", tankIdx: 5, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 3 },
  { offset: -2,  status: "completed", tankIdx: 0, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 4 },
  { offset: -1,  status: "completed", tankIdx: 1, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: false, commentsIdx: 5 },

  // ── approved (7) ────────────────────────────────────────────────────────────
  { offset: -29, status: "approved", tankIdx: 2, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, commentsIdx: 6 },
  { offset: -25, status: "approved", tankIdx: 3, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 0, withFindings: true, findingsIdx: 3 },
  { offset: -21, status: "approved", tankIdx: 4, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 1 },
  { offset: -17, status: "approved", tankIdx: 5, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 2 },
  { offset: -13, status: "approved", tankIdx: 0, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: false, commentsIdx: 3 },
  { offset: -9,  status: "approved", tankIdx: 1, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, commentsIdx: 4 },
  { offset: -5,  status: "approved", tankIdx: 2, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 5 },

  // ── pending_approval (5) ────────────────────────────────────────────────────
  { offset: -4, status: "pending_approval", tankIdx: 3, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 6 },
  { offset: -3, status: "pending_approval", tankIdx: 4, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, commentsIdx: 0 },
  { offset: -2, status: "pending_approval", tankIdx: 5, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: false, commentsIdx: 1 },
  { offset: -1, status: "pending_approval", tankIdx: 0, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, commentsIdx: 2 },
  { offset:  0, status: "pending_approval", tankIdx: 1, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, commentsIdx: 3 },

  // ── overdue (5) — past scheduled date, not completed ────────────────────────
  { offset: -6, status: "overdue", tankIdx: 2, opIdx: 0, supIdx: 0, freqIdx: 0 },
  { offset: -5, status: "overdue", tankIdx: 3, opIdx: 1, supIdx: 1, freqIdx: 1 },
  { offset: -4, status: "overdue", tankIdx: 4, opIdx: 2, supIdx: 0, freqIdx: 2 },
  { offset: -3, status: "overdue", tankIdx: 5, opIdx: 3, supIdx: 1, freqIdx: 3 },
  { offset: -2, status: "overdue", tankIdx: 0, opIdx: 0, supIdx: 0, freqIdx: 0 },

  // ── flagged (5) ─────────────────────────────────────────────────────────────
  { offset: -15, status: "flagged", tankIdx: 1, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, withFindings: true, findingsIdx: 4, commentsIdx: 4 },
  { offset: -12, status: "flagged", tankIdx: 2, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, withFindings: true, findingsIdx: 5, commentsIdx: 5 },
  { offset:  -9, status: "flagged", tankIdx: 3, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: false, withFindings: true, findingsIdx: 6, commentsIdx: 6 },
  { offset:  -6, status: "flagged", tankIdx: 4, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, withFindings: true, findingsIdx: 0, commentsIdx: 0 },
  { offset:  -3, status: "flagged", tankIdx: 5, opIdx: 1, supIdx: 1, freqIdx: 1, withPhotos: true, withFindings: true, findingsIdx: 1, commentsIdx: 1 },

  // ── escalated (3) ───────────────────────────────────────────────────────────
  { offset: -20, status: "escalated", tankIdx: 2, opIdx: 2, supIdx: 0, freqIdx: 2, withPhotos: true, withFindings: true, findingsIdx: 2, commentsIdx: 2 },
  { offset: -12, status: "escalated", tankIdx: 3, opIdx: 3, supIdx: 1, freqIdx: 3, withPhotos: true, withFindings: true, findingsIdx: 3, commentsIdx: 3 },
  { offset:  -6, status: "escalated", tankIdx: 4, opIdx: 0, supIdx: 0, freqIdx: 0, withPhotos: true, withFindings: true, findingsIdx: 4, commentsIdx: 4 },

  // ── scheduled — future (5) ──────────────────────────────────────────────────
  { offset:  1, status: "scheduled", tankIdx: 0, opIdx: 1, supIdx: 1, freqIdx: 0 },
  { offset:  3, status: "scheduled", tankIdx: 1, opIdx: 2, supIdx: 0, freqIdx: 1 },
  { offset:  5, status: "scheduled", tankIdx: 2, opIdx: 3, supIdx: 1, freqIdx: 2 },
  { offset:  7, status: "scheduled", tankIdx: 3, opIdx: 0, supIdx: 0, freqIdx: 3 },
  { offset: 14, status: "scheduled", tankIdx: 4, opIdx: 1, supIdx: 1, freqIdx: 0 },
];

function buildTasks(): Task[] {
  return SEEDS.map((s, i) => {
    const id = `task-${String(i + 1).padStart(3, "0")}`;
    const tank = TANKS[s.tankIdx];
    const operator = USERS[s.opIdx];          // u1-u4
    const supervisor = USERS[4 + s.supIdx];   // u5 or u6
    const scheduledDate = ymd(addDays(TODAY, s.offset));
    const isDone = ["completed", "approved", "pending_approval"].includes(s.status);
    const isFlagged =
      s.withFindings === true ||
      s.status === "flagged" ||
      s.status === "escalated";

    return {
      id,
      tankId: tank.id,
      tankName: tank.name,
      line: tank.line,
      area: tank.area,
      assignedOperator: operator.name,
      supervisor: supervisor.name,
      scheduledDate,
      completedAt: isDone ? completedAt(scheduledDate, i) : undefined,
      status: s.status,
      comments:
        s.commentsIdx !== undefined
          ? COMMENTS_POOL[s.commentsIdx % COMMENTS_POOL.length]
          : undefined,
      findings:
        s.withFindings && s.findingsIdx !== undefined
          ? FINDINGS_POOL[s.findingsIdx % FINDINGS_POOL.length]
          : undefined,
      isFlagged,
      beforePhotoUrl: s.withPhotos ? photo(id, "before") : undefined,
      afterPhotoUrl: s.withPhotos && isDone ? photo(id, "after") : undefined,
      frequency: FREQUENCIES[s.freqIdx % FREQUENCIES.length],
    };
  });
}

// ── In-memory store (module-level singleton) ───────────────────────────────────

const TASKS: Task[] = buildTasks();

// ── Query helpers ──────────────────────────────────────────────────────────────

/** All tasks whose scheduledDate matches dateISO (accepts "today"). */
export function getTasksByDate(dateISO: string): Task[] {
  const target =
    dateISO === "today"
      ? ymd(TODAY)
      : dateISO;
  return TASKS.filter((t) => t.scheduledDate === target);
}

/** All tasks within a calendar month (1-based month). */
export function getTasksByMonth(year: number, month: number): Task[] {
  const ref = new Date(year, month - 1, 1);
  const interval = { start: startOfMonth(ref), end: endOfMonth(ref) };
  return TASKS.filter((t) =>
    isWithinInterval(parseISO(t.scheduledDate), interval)
  );
}

export function getFlaggedTasks(): Task[] {
  return TASKS.filter((t) => t.isFlagged);
}

export function getPendingApprovalTasks(): Task[] {
  return TASKS.filter((t) => t.status === "pending_approval");
}

export function getTaskById(id: string): Task | undefined {
  return TASKS.find((t) => t.id === id);
}

export function getKpiSummary(): {
  completionRate: number;
  overdueCount: number;
  flaggedCount: number;
  recurringIssueTanks: Array<{ tankName: string; count: number }>;
} {
  const total = TASKS.length;
  const done = TASKS.filter(
    (t) => t.status === "completed" || t.status === "approved"
  ).length;

  const overdueCount = TASKS.filter((t) => t.status === "overdue").length;
  const flaggedCount = TASKS.filter((t) => t.isFlagged).length;

  const issueMap: Record<string, { tankName: string; count: number }> = {};
  TASKS.filter(
    (t) =>
      t.isFlagged || t.status === "escalated" || t.status === "flagged"
  ).forEach((t) => {
    if (!issueMap[t.tankId]) {
      issueMap[t.tankId] = { tankName: t.tankName, count: 0 };
    }
    issueMap[t.tankId].count++;
  });

  const recurringIssueTanks = Object.values(issueMap)
    .filter((e) => e.count > 1)
    .sort((a, b) => b.count - a.count);

  return {
    completionRate: total > 0 ? Math.round((done / total) * 100) : 0,
    overdueCount,
    flaggedCount,
    recurringIssueTanks,
  };
}

// ── Side-effect stub ───────────────────────────────────────────────────────────

export type TaskCompletionPayload = {
  comments?: string;
  findings?: string;
  isFlagged?: boolean;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
};

export function submitTaskCompletion(
  taskId: string,
  payload: TaskCompletionPayload
): Promise<void> {
  console.log("[mock] submitTaskCompletion", { taskId, payload });
  return new Promise((resolve) => setTimeout(resolve, 800));
}

// ── Convenience re-exports for components that want the full list ──────────────

export { TASKS };

// ── Unused-import guard (satisfies noUnusedLocals for isSameDay) ──────────────
// isSameDay is available for callers via the types barrel; it's kept here
// so downstream code can tree-shake it from a single import location.
void (isSameDay as unknown);

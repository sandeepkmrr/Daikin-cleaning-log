import { useState, useEffect } from "react";
import type { ComponentType } from "react";
import { formatDistanceToNow, parseISO, format } from "date-fns";
import {
  CheckCircle2,
  Flag,
  Clock,
  CalendarDays,
  Camera,
  MessageSquare,
  PartyPopper,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  getPendingApprovalTasks,
  getFlaggedTasks,
  type Task,
  type TaskStatus,
} from "@/lib/mock-data";

// ── Loading skeleton ──────────────────────────────────────────────────────────

function ApprovalsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-5 w-8 rounded-full" />
      </div>
      <div className="space-y-4">
        <div className="flex gap-1">
          <Skeleton className="h-9 w-40 rounded-md" />
          <Skeleton className="h-9 w-36 rounded-md" />
        </div>
        <div className="rounded-md border">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3 border-b last:border-0">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-24 rounded-full" />
              <div className="ml-auto flex gap-2">
                <Skeleton className="h-7 w-20 rounded-md" />
                <Skeleton className="h-7 w-16 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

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

// ── Helpers ───────────────────────────────────────────────────────────────────

function relTime(task: Task): string {
  const dateStr = task.completedAt ?? task.scheduledDate;
  return formatDistanceToNow(parseISO(dateStr), { addSuffix: true });
}

type AuditEvent = {
  label: string;
  time: string;
  Icon: ComponentType<{ className?: string }>;
};

function buildAuditTrail(task: Task): AuditEvent[] {
  const events: AuditEvent[] = [
    {
      label: `Scheduled by ${task.supervisor}`,
      time:  format(parseISO(task.scheduledDate), "MMM d, yyyy"),
      Icon:  CalendarDays,
    },
  ];

  if (task.completedAt) {
    events.push({
      label: `Completed by ${task.assignedOperator}`,
      time:  format(parseISO(task.completedAt), "MMM d, yyyy h:mm a"),
      Icon:  CheckCircle2,
    });
  }

  if (task.isFlagged || task.status === "flagged" || task.status === "escalated") {
    events.push({
      label: "Flagged for supervisor review",
      time:  task.completedAt
        ? format(parseISO(task.completedAt), "MMM d, yyyy")
        : format(parseISO(task.scheduledDate), "MMM d, yyyy"),
      Icon: Flag,
    });
  }

  if (task.status === "pending_approval") {
    events.push({
      label: `Submitted for approval by ${task.assignedOperator}`,
      time:  task.completedAt
        ? format(parseISO(task.completedAt), "MMM d, yyyy h:mm a")
        : "—",
      Icon: Clock,
    });
  }

  return events;
}

// ── Count pill (for tab triggers) ─────────────────────────────────────────────

function CountPill({ n, variant = "amber" }: { n: number; variant?: "amber" | "purple" }) {
  const cls =
    variant === "purple"
      ? "bg-purple-100 text-purple-800"
      : "bg-amber-100 text-amber-800";
  return (
    <span
      className={`ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold leading-none ${cls}`}
    >
      {n}
    </span>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
      <PartyPopper className="h-10 w-10" />
      <p className="text-sm font-medium text-slate-600">
        All caught up — no items waiting on you.
      </p>
    </div>
  );
}

// ── Photo slot (sheet) ────────────────────────────────────────────────────────

function PhotoSlot({ url, label }: { url?: string; label: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      {url ? (
        <img
          src={url}
          alt={label}
          className="h-40 w-full rounded-lg object-cover"
        />
      ) : (
        <div className="flex h-40 w-full items-center justify-center rounded-lg bg-slate-100">
          <Camera className="h-8 w-8 text-slate-300" />
        </div>
      )}
    </div>
  );
}

// ── Task detail sheet body ────────────────────────────────────────────────────

function TaskDetailBody({ task }: { task: Task }) {
  const trail = buildAuditTrail(task);
  return (
    <div className="mt-5 space-y-5">
      {/* Photos */}
      <div className="grid grid-cols-2 gap-3">
        <PhotoSlot url={task.beforePhotoUrl} label="Before" />
        <PhotoSlot url={task.afterPhotoUrl}  label="After"  />
      </div>

      <Separator />

      {/* Task meta */}
      <div className="grid grid-cols-2 gap-y-3 text-sm">
        {(
          [
            ["Operator",  task.assignedOperator],
            ["Supervisor", task.supervisor],
            ["Line",       task.line],
            ["Area",       task.area],
            ["Scheduled",  format(parseISO(task.scheduledDate), "MMM d, yyyy")],
            ["Frequency",  task.frequency.replace("_", " ")],
          ] as [string, string][]
        ).map(([label, value]) => (
          <div key={label}>
            <p className="text-xs text-slate-400">{label}</p>
            <p className="font-medium text-slate-800">{value}</p>
          </div>
        ))}
      </div>

      <Separator />

      {/* Comments */}
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Comments
        </p>
        <p className="text-sm text-slate-700 leading-relaxed">
          {task.comments ?? (
            <span className="italic text-slate-400">No comments provided.</span>
          )}
        </p>
      </div>

      {/* Findings */}
      {task.findings && (
        <>
          <Separator />
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Findings
            </p>
            <p className="text-sm text-slate-700 leading-relaxed">{task.findings}</p>
          </div>
        </>
      )}

      <Separator />

      {/* Audit trail */}
      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Audit Trail
        </p>
        <ol className="space-y-3">
          {trail.map((evt, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100">
                <evt.Icon className="h-3.5 w-3.5 text-slate-500" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-slate-700">{evt.label}</p>
                <p className="text-xs text-slate-400">{evt.time}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ── Add-comment dialog ────────────────────────────────────────────────────────

type CommentDialogProps = {
  task: Task | null;
  open: boolean;
  comment: string;
  onCommentChange: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

function CommentDialog({
  task,
  open,
  comment,
  onCommentChange,
  onClose,
  onSubmit,
}: CommentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Comment</DialogTitle>
          <DialogDescription>
            {task?.tankName} — {task?.line} · {task?.area}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          placeholder="Enter your comment…"
          rows={4}
          value={comment}
          onChange={(e) => onCommentChange(e.target.value)}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            style={{ backgroundColor: "#00A0E4" }}
            className="text-white"
            onClick={onSubmit}
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Action button sets ────────────────────────────────────────────────────────

type PendingActionsProps = {
  task: Task;
  onApprove: (t: Task, e: React.MouseEvent) => void;
  onReject:  (t: Task, e: React.MouseEvent) => void;
};

function PendingActions({ task, onApprove, onReject }: PendingActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        style={{ backgroundColor: "#00A0E4" }}
        className="text-white h-7 text-xs"
        onClick={(e) => onApprove(task, e)}
      >
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs text-destructive border-destructive hover:bg-destructive/10"
        onClick={(e) => onReject(task, e)}
      >
        Reject
      </Button>
    </div>
  );
}

type FlaggedActionsProps = {
  task: Task;
  onComment:  (t: Task, e: React.MouseEvent) => void;
  onEscalate: (t: Task, e: React.MouseEvent) => void;
};

function FlaggedActions({ task, onComment, onEscalate }: FlaggedActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        className="h-7 text-xs gap-1"
        onClick={(e) => onComment(task, e)}
      >
        <MessageSquare className="h-3 w-3" />
        Comment
      </Button>
      {/* [ASSUMPTION] Escalate is allowed without a prior comment or status change.
          Real gate: require a comment before escalation is permitted. */}
      <Button
        size="sm"
        variant="destructive"
        className="h-7 text-xs"
        onClick={(e) => onEscalate(task, e)}
      >
        Escalate
      </Button>
    </div>
  );
}

// ── Desktop table rows ────────────────────────────────────────────────────────

type PendingRowProps = PendingActionsProps & { onRowClick: (t: Task) => void };

function PendingRow({ task, onRowClick, onApprove, onReject }: PendingRowProps) {
  return (
    <TableRow
      onClick={() => onRowClick(task)}
      className="cursor-pointer hover:bg-slate-50"
    >
      <TableCell className="font-medium text-slate-800">{task.tankName}</TableCell>
      <TableCell className="text-slate-500">{task.line} / {task.area}</TableCell>
      <TableCell className="text-slate-500">{task.assignedOperator}</TableCell>
      <TableCell className="text-slate-500 whitespace-nowrap">{relTime(task)}</TableCell>
      <TableCell>
        <Badge variant="outline" className={`text-[11px] ${STATUS_BADGE_CLS[task.status]}`}>
          {STATUS_LABEL[task.status]}
        </Badge>
      </TableCell>
      <TableCell onClick={(e) => e.stopPropagation()}>
        <PendingActions task={task} onApprove={onApprove} onReject={onReject} />
      </TableCell>
    </TableRow>
  );
}

type FlaggedRowProps = FlaggedActionsProps & { onRowClick: (t: Task) => void };

function FlaggedRow({ task, onRowClick, onComment, onEscalate }: FlaggedRowProps) {
  return (
    <TableRow
      onClick={() => onRowClick(task)}
      className="cursor-pointer hover:bg-slate-50"
    >
      <TableCell>
        <div className="flex items-center gap-1.5 font-medium text-slate-800">
          {task.isFlagged && <Flag className="h-3.5 w-3.5 shrink-0 text-red-500" />}
          {task.tankName}
        </div>
      </TableCell>
      <TableCell className="text-slate-500">{task.line} / {task.area}</TableCell>
      <TableCell className="text-slate-500">{task.assignedOperator}</TableCell>
      <TableCell className="text-slate-500 whitespace-nowrap">{relTime(task)}</TableCell>
      <TableCell>
        <Badge variant="outline" className={`text-[11px] ${STATUS_BADGE_CLS[task.status]}`}>
          {STATUS_LABEL[task.status]}
        </Badge>
      </TableCell>
      <TableCell onClick={(e) => e.stopPropagation()}>
        <FlaggedActions task={task} onComment={onComment} onEscalate={onEscalate} />
      </TableCell>
    </TableRow>
  );
}

// ── Mobile cards ──────────────────────────────────────────────────────────────

function MobilePendingCard({
  task,
  onCardClick,
  onApprove,
  onReject,
}: PendingActionsProps & { onCardClick: (t: Task) => void }) {
  return (
    <Card
      onClick={() => onCardClick(task)}
      className="cursor-pointer hover:shadow-md transition-shadow"
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-800 text-sm">{task.tankName}</p>
            <p className="text-xs text-slate-500 mt-0.5">{task.line} · {task.area}</p>
          </div>
          <Badge variant="outline" className={`shrink-0 text-[10px] ${STATUS_BADGE_CLS[task.status]}`}>
            {STATUS_LABEL[task.status]}
          </Badge>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{task.assignedOperator}</span>
          <span>{relTime(task)}</span>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <PendingActions task={task} onApprove={onApprove} onReject={onReject} />
        </div>
      </CardContent>
    </Card>
  );
}

function MobileFlaggedCard({
  task,
  onCardClick,
  onComment,
  onEscalate,
}: FlaggedActionsProps & { onCardClick: (t: Task) => void }) {
  return (
    <Card
      onClick={() => onCardClick(task)}
      className="cursor-pointer hover:shadow-md transition-shadow"
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {task.isFlagged && <Flag className="h-3.5 w-3.5 shrink-0 text-red-500" />}
              <p className="truncate font-semibold text-slate-800 text-sm">{task.tankName}</p>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{task.line} · {task.area}</p>
          </div>
          <Badge variant="outline" className={`shrink-0 text-[10px] ${STATUS_BADGE_CLS[task.status]}`}>
            {STATUS_LABEL[task.status]}
          </Badge>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{task.assignedOperator}</span>
          <span>{relTime(task)}</span>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <FlaggedActions task={task} onComment={onComment} onEscalate={onEscalate} />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Tab panels ────────────────────────────────────────────────────────────────

const TABLE_HEADS = ["Tank", "Line / Area", "Operator", "Submitted", "Status", "Actions"];

type PendingPanelProps = {
  tasks: Task[];
  onRowClick: (t: Task) => void;
  onApprove:  (t: Task, e: React.MouseEvent) => void;
  onReject:   (t: Task, e: React.MouseEvent) => void;
};

function PendingPanel({ tasks, onRowClick, onApprove, onReject }: PendingPanelProps) {
  if (tasks.length === 0) return <EmptyState />;
  const actions = { onApprove, onReject };
  return (
    <>
      {/* Mobile */}
      <div className="space-y-3 md:hidden">
        {tasks.map((t) => (
          <MobilePendingCard key={t.id} task={t} onCardClick={onRowClick} {...actions} />
        ))}
      </div>
      {/* Desktop */}
      <div className="hidden md:block rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {TABLE_HEADS.map((h) => (
                <TableHead key={h} className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((t) => (
              <PendingRow key={t.id} task={t} onRowClick={onRowClick} {...actions} />
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

type FlaggedPanelProps = {
  tasks: Task[];
  onRowClick:  (t: Task) => void;
  onComment:   (t: Task, e: React.MouseEvent) => void;
  onEscalate:  (t: Task, e: React.MouseEvent) => void;
};

function FlaggedPanel({ tasks, onRowClick, onComment, onEscalate }: FlaggedPanelProps) {
  if (tasks.length === 0) return <EmptyState />;
  const actions = { onComment, onEscalate };
  return (
    <>
      {/* Mobile */}
      <div className="space-y-3 md:hidden">
        {tasks.map((t) => (
          <MobileFlaggedCard key={t.id} task={t} onCardClick={onRowClick} {...actions} />
        ))}
      </div>
      {/* Desktop */}
      <div className="hidden md:block rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {TABLE_HEADS.map((h) => (
                <TableHead key={h} className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((t) => (
              <FlaggedRow key={t.id} task={t} onRowClick={onRowClick} {...actions} />
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ApprovalsPage() {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(t);
  }, []);

  // Mutable local copies for optimistic removal
  const [pendingTasks, setPendingTasks] = useState<Task[]>(() => getPendingApprovalTasks());
  const [flaggedTasks, setFlaggedTasks] = useState<Task[]>(() => getFlaggedTasks());

  // Sheet state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [sheetOpen,    setSheetOpen]    = useState(false);

  // Comment dialog state
  const [commentTarget, setCommentTarget] = useState<Task | null>(null);
  const [dialogOpen,    setDialogOpen]    = useState(false);
  const [comment,       setComment]       = useState("");

  const totalCount = pendingTasks.length + flaggedTasks.length;

  // ── Sheet ──────────────────────────────────────────────────────────────────
  function openSheet(task: Task) {
    setSelectedTask(task);
    setSheetOpen(true);
  }

  // ── Pending actions ────────────────────────────────────────────────────────
  function handleApprove(task: Task, e: React.MouseEvent) {
    e.stopPropagation();
    console.log("approve", task.id);
    setPendingTasks((prev) => prev.filter((t) => t.id !== task.id));
    toast({ title: "Task approved", description: `${task.tankName} marked as approved.` });
  }

  function handleReject(task: Task, e: React.MouseEvent) {
    e.stopPropagation();
    console.log("reject", task.id);
    setPendingTasks((prev) => prev.filter((t) => t.id !== task.id));
    toast({
      variant: "destructive",
      title: "Task rejected",
      description: `${task.tankName} sent back for rework.`,
    });
  }

  // ── Flagged actions ────────────────────────────────────────────────────────
  function handleOpenComment(task: Task, e: React.MouseEvent) {
    e.stopPropagation();
    setCommentTarget(task);
    setComment("");
    setDialogOpen(true);
  }

  function handleSubmitComment() {
    console.log("comment", commentTarget?.id, comment);
    toast({ title: "Comment added", description: "Your comment has been recorded." });
    setDialogOpen(false);
    setComment("");
    setCommentTarget(null);
  }

  function handleEscalate(task: Task, e: React.MouseEvent) {
    e.stopPropagation();
    // [ASSUMPTION] No validation gate here — see comment in FlaggedActions.
    console.log("escalate", task.id);
    setFlaggedTasks((prev) => prev.filter((t) => t.id !== task.id));
    toast({
      variant: "destructive",
      title: "Task escalated",
      description: `${task.tankName} escalated to Quality team.`,
    });
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) return <ApprovalsSkeleton />;

  return (
    <div className="p-6 space-y-6">
      {/* ── Page header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold text-slate-800">Approvals &amp; Flags</h1>
        {totalCount > 0 && (
          <Badge className="rounded-full px-2.5 py-0.5 text-xs font-bold bg-red-500 text-white border-red-500">
            {totalCount}
          </Badge>
        )}
      </div>

      {/* ── Tabs ─────────────────────────────────────────────────────────────── */}
      <Tabs defaultValue="pending">
        <TabsList className="h-auto p-1">
          <TabsTrigger value="pending" className="text-sm">
            Pending Approval
            <CountPill n={pendingTasks.length} variant="amber" />
          </TabsTrigger>
          <TabsTrigger value="flagged" className="text-sm">
            Flagged Items
            <CountPill n={flaggedTasks.length} variant="purple" />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          <PendingPanel
            tasks={pendingTasks}
            onRowClick={openSheet}
            onApprove={handleApprove}
            onReject={handleReject}
          />
        </TabsContent>

        <TabsContent value="flagged" className="mt-4">
          <FlaggedPanel
            tasks={flaggedTasks}
            onRowClick={openSheet}
            onComment={handleOpenComment}
            onEscalate={handleEscalate}
          />
        </TabsContent>
      </Tabs>

      {/* ── Task detail sheet ────────────────────────────────────────────────── */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle className="flex flex-wrap items-center gap-2 pr-6">
              {selectedTask?.tankName}
              {selectedTask && (
                <Badge
                  variant="outline"
                  className={`text-[11px] font-semibold ${STATUS_BADGE_CLS[selectedTask.status]}`}
                >
                  {STATUS_LABEL[selectedTask.status]}
                </Badge>
              )}
            </SheetTitle>
            <SheetDescription>
              {selectedTask
                ? `${selectedTask.line} · ${selectedTask.area} · ${selectedTask.assignedOperator}`
                : ""}
            </SheetDescription>
          </SheetHeader>

          {selectedTask && <TaskDetailBody task={selectedTask} />}
        </SheetContent>
      </Sheet>

      {/* ── Add comment dialog ───────────────────────────────────────────────── */}
      <CommentDialog
        task={commentTarget}
        open={dialogOpen}
        comment={comment}
        onCommentChange={setComment}
        onClose={() => { setDialogOpen(false); setComment(""); setCommentTarget(null); }}
        onSubmit={handleSubmitComment}
      />
    </div>
  );
}

import { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Upload, Flag, CalendarX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  getTaskById,
  submitTaskCompletion,
  type Task,
  type TaskStatus,
} from "@/lib/mock-data";

// ── Shared status display (same palette as DayDetailPage) ─────────────────────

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

const FREQ_LABEL: Record<Task["frequency"], string> = {
  weekly:    "Weekly",
  biweekly:  "Bi-weekly",
  monthly:   "Monthly",
  on_demand: "On Demand",
};

// ── Placeholder prior-cleaning entries ────────────────────────────────────────

const PRIOR_CLEANINGS: Array<{
  date: string;
  status: "approved" | "completed";
  seed: string;
}> = [
  { date: "2026-04-14", status: "approved",  seed: "prior-alpha" },
  { date: "2026-03-31", status: "completed", seed: "prior-beta"  },
  { date: "2026-03-17", status: "approved",  seed: "prior-gamma" },
];

// ── Photo drop zone ───────────────────────────────────────────────────────────

type PhotoZoneProps = {
  label: string;
  preview: string | null;
  onFile: (file: File) => void;
};

function PhotoZone({ label, preview, onFile }: PhotoZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function accept(files: FileList | null) {
    const file = files?.[0];
    if (file?.type.startsWith("image/")) onFile(file);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Upload ${label}`}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        accept(e.dataTransfer.files);
      }}
      className={[
        "group relative flex min-h-[140px] cursor-pointer select-none flex-col",
        "items-center justify-center gap-2 overflow-hidden rounded-lg",
        "border-2 border-dashed transition-colors focus:outline-none",
        isDragging
          ? "border-primary bg-primary/5"
          : preview
          ? "border-slate-200"
          : "border-slate-300 hover:border-primary hover:bg-slate-50",
      ].join(" ")}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => accept(e.target.files)}
      />

      {preview ? (
        <>
          <img
            src={preview}
            alt={label}
            className="absolute inset-0 h-full w-full object-cover"
          />
          {/* Change overlay */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <Upload className="h-5 w-5 text-white" />
            <span className="text-[11px] font-semibold text-white">Change</span>
          </div>
        </>
      ) : (
        <>
          <Upload className="h-6 w-6 text-slate-400" />
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Click or drag &amp; drop
            </p>
          </div>
        </>
      )}
    </div>
  );
}

// ── Detail row (read-only) ────────────────────────────────────────────────────

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-800">{value}</span>
    </div>
  );
}

// ── Not-found state ───────────────────────────────────────────────────────────

function NotFound({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-28 text-slate-400">
      <CalendarX className="h-12 w-12" />
      <p className="text-sm font-medium text-slate-600">Task not found</p>
      <Button variant="outline" size="sm" onClick={onBack}>
        ← Back to calendar
      </Button>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function TaskCompletionPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate   = useNavigate();
  const { toast }  = useToast();

  const task = getTaskById(taskId ?? "");

  // ── Form state ─────────────────────────────────────────────────────────────
  const [beforeFile,    setBeforeFile]    = useState<File | null>(null);
  const [beforePreview, setBeforePreview] = useState<string | null>(null);
  const [afterFile,     setAfterFile]     = useState<File | null>(null);
  const [afterPreview,  setAfterPreview]  = useState<string | null>(null);
  const [comments,      setComments]      = useState("");
  const [findings,      setFindings]      = useState("");
  const [isFlagged,     setIsFlagged]     = useState(task?.isFlagged ?? false);
  const [isSubmitting,  setIsSubmitting]  = useState(false);

  if (!task) return <NotFound onBack={() => navigate("/")} />;

  // Capture after null check so TypeScript can use them inside hoisted closures
  const taskScheduledDate = task.scheduledDate;
  const formattedDate = format(parseISO(taskScheduledDate), "EEEE, MMMM d, yyyy");

  // ── File handlers (revoke old object-URL before creating a new one) ────────
  function handleBeforeFile(file: File) {
    setBeforeFile(file);
    setBeforePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function handleAfterFile(file: File) {
    setAfterFile(file);
    setAfterPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  // ── Submit ─────────────────────────────────────────────────────────────────
  async function handleSubmit() {
    const missing: string[] = [];
    if (!beforeFile)    missing.push("Before photo");
    if (!afterFile)     missing.push("After photo");
    if (!comments.trim()) missing.push("Comments");

    if (missing.length > 0) {
      toast({
        variant: "destructive",
        title: "Cannot submit — fields missing",
        description: missing.join(" · "),
      });
      return;
    }

    setIsSubmitting(true);
    await submitTaskCompletion(taskId!, {
      comments:       comments.trim(),
      findings:       findings.trim() || undefined,
      isFlagged,
      beforePhotoUrl: beforePreview ?? undefined,
      afterPhotoUrl:  afterPreview  ?? undefined,
    });

    toast({
      title: isFlagged ? "Flagged & submitted" : "Submitted for approval",
      description: isFlagged
        ? "Supervisor follow-up required before close-out."
        : "Task sent to your supervisor for review.",
    });

    setTimeout(() => navigate(`/day/${taskScheduledDate}`), 1300);
  }

  // ── Save draft (no validation, stays on page) ──────────────────────────────
  async function handleDraft() {
    setIsSubmitting(true);
    await submitTaskCompletion(taskId!, {
      comments:       comments.trim() || undefined,
      findings:       findings.trim() || undefined,
      isFlagged,
      beforePhotoUrl: beforePreview ?? undefined,
      afterPhotoUrl:  afterPreview  ?? undefined,
    });
    setIsSubmitting(false);
    toast({
      title: "Draft saved",
      description: "Your progress has been saved. You can return to finish later.",
    });
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">

      {/* ── In-page header ──────────────────────────────────────────────────── */}
      <div className="flex items-start gap-3">
        <button
          aria-label="Back"
          onClick={() => navigate(`/day/${task.scheduledDate}`)}
          className="mt-1 shrink-0 rounded-md p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800 leading-snug">
              {task.tankName}
            </h1>
            <Badge
              variant="outline"
              className={`text-[11px] font-semibold ${STATUS_BADGE_CLS[task.status]}`}
            >
              {STATUS_LABEL[task.status]}
            </Badge>
            {task.isFlagged && (
              <Flag className="h-4 w-4 text-red-500" aria-label="Flagged" />
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            {task.line} · {task.area} · Scheduled {formattedDate}
          </p>
        </div>
      </div>

      {/* ── Two-column body ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

        {/* ── Left column — context (read-only) ─────────────────────────────── */}
        <div className="space-y-4">

          {/* Task Details */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="text-sm font-semibold text-slate-700">
                Task Details
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="px-5 pt-4 pb-5 space-y-3">
              <DetailRow label="Assigned To"  value={task.assignedOperator} />
              <DetailRow label="Supervisor"   value={task.supervisor} />
              <DetailRow label="Frequency"    value={FREQ_LABEL[task.frequency]} />
              <DetailRow
                label="Scheduled"
                value={format(parseISO(task.scheduledDate), "MMM d, yyyy")}
              />
              {task.completedAt && (
                <DetailRow
                  label="Completed At"
                  value={format(parseISO(task.completedAt), "MMM d, yyyy h:mm a")}
                />
              )}
              {task.comments && (
                <div className="pt-1 border-t border-slate-100">
                  <p className="text-xs text-slate-500 mb-1">Prior comments</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{task.comments}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Previous Cleanings */}
          <Card>
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="text-sm font-semibold text-slate-700">
                Previous Cleanings
              </CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="px-5 pt-4 pb-5 space-y-3">
              {PRIOR_CLEANINGS.map((entry) => (
                <div key={entry.seed} className="flex items-center gap-3">
                  <img
                    src={`https://picsum.photos/seed/${entry.seed}/80/60`}
                    alt="Prior cleaning thumbnail"
                    className="h-10 w-14 shrink-0 rounded object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-700">
                      {format(parseISO(entry.date), "MMM d, yyyy")}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {task.assignedOperator}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] font-semibold ${STATUS_BADGE_CLS[entry.status]}`}
                  >
                    {STATUS_LABEL[entry.status]}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* ── Right column — completion form ───────────────────────────────── */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-semibold text-slate-700">
              Complete This Task
            </CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="px-5 pt-5 pb-6 space-y-5">

            {/* Photo zones */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Photos <span className="text-red-500">*</span>
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <PhotoZone
                  label="Before photo"
                  preview={beforePreview}
                  onFile={handleBeforeFile}
                />
                <PhotoZone
                  label="After photo"
                  preview={afterPreview}
                  onFile={handleAfterFile}
                />
              </div>
            </div>

            {/* Comments */}
            <div className="space-y-1.5">
              <Label htmlFor="comments" className="text-sm font-medium">
                Comments <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="comments"
                placeholder="Notes about the cleaning…"
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>

            {/* Findings */}
            <div className="space-y-1.5">
              <Label htmlFor="findings" className="text-sm font-medium">
                Findings{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <p className="text-xs text-slate-400 leading-relaxed">
                Report anything abnormal observed during cleaning.
              </p>
              <Textarea
                id="findings"
                placeholder="Describe any abnormal observations…"
                rows={2}
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
              />
            </div>

            {/* Flag toggle */}
            <div
              className={[
                "rounded-lg border p-3.5 transition-colors",
                isFlagged ? "border-red-200 bg-red-50" : "border-slate-200",
              ].join(" ")}
            >
              <label
                htmlFor="flag-task"
                className="flex cursor-pointer items-center gap-2.5"
              >
                <input
                  id="flag-task"
                  type="checkbox"
                  checked={isFlagged}
                  onChange={(e) => setIsFlagged(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-red-500"
                />
                <Flag
                  className={[
                    "h-4 w-4 shrink-0 transition-colors",
                    isFlagged ? "text-red-500" : "text-slate-400",
                  ].join(" ")}
                />
                <span className="text-sm font-medium text-slate-700 select-none">
                  Flag this task for supervisor attention
                </span>
              </label>

              {isFlagged && (
                <p className="mt-2 pl-[52px] text-xs font-medium text-red-600 leading-relaxed">
                  A flagged task requires supervisor follow-up before close-out.
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-1">
              <Button
                variant="outline"
                className="flex-1"
                disabled={isSubmitting}
                onClick={handleDraft}
              >
                Save Draft
              </Button>
              <Button
                className="flex-1 text-white font-semibold"
                style={{ backgroundColor: "#00A0E4" }}
                disabled={isSubmitting}
                onClick={handleSubmit}
              >
                {isSubmitting ? "Submitting…" : "Submit for Approval"}
              </Button>
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  );
}

"use client";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { CheckSquare, Plus, X, LayoutGrid, List, Flag, Calendar, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/Skeleton";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  client: { id: string; name: string } | null;
};
type Client = { id: string; name: string };

const STATUS_OPTIONS = ["TODO", "IN_PROGRESS", "DONE"];
const STATUS_LABELS: Record<string, string> = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" };
const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-gray-100 text-gray-600",
  IN_PROGRESS: "bg-blue-50 text-blue-700",
  DONE: "bg-green-50 text-green-700",
};
const COLUMN_STYLES: Record<string, { header: string; dot: string }> = {
  TODO: { header: "text-gray-600", dot: "bg-gray-400" },
  IN_PROGRESS: { header: "text-blue-700", dot: "bg-blue-500" },
  DONE: { header: "text-green-700", dot: "bg-green-500" },
};

const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const PRIORITY_LABELS: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
const PRIORITY_COLORS: Record<string, string> = {
  LOW: "text-gray-400",
  MEDIUM: "text-blue-500",
  HIGH: "text-amber-500",
  URGENT: "text-red-500",
};
const PRIORITY_BG: Record<string, string> = {
  LOW: "bg-gray-50 text-gray-500",
  MEDIUM: "bg-blue-50 text-blue-600",
  HIGH: "bg-amber-50 text-amber-600",
  URGENT: "bg-red-50 text-red-600",
};

function formatDueDate(raw: string | null, done = false): { label: string; overdue: boolean; soon: boolean } | null {
  if (!raw) return null;
  const d = new Date(raw);
  const now = new Date();
  // Finished tasks just show their date — "overdue" no longer applies
  if (done) {
    return { label: d.toLocaleDateString("en", { month: "short", day: "numeric" }), overdue: false, soon: false };
  }
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  const overdue = diff < 0;
  const soon = !overdue && days <= 3;
  let label: string;
  if (overdue) label = days === -1 ? "Due yesterday" : `${Math.abs(days)}d overdue`;
  else if (days === 0) label = "Due today";
  else if (days === 1) label = "Due tomorrow";
  else label = `Due ${d.toLocaleDateString("en", { month: "short", day: "numeric" })}`;
  return { label, overdue, soon };
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [view, setView] = useState<"table" | "kanban">("kanban");
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    const res = await fetch(`/api/tasks?${params}`);
    setTasks(await res.json());
    setLoading(false);
  }, [statusFilter, priorityFilter]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);
  useEffect(() => {
    fetch("/api/clients?limit=100").then((r) => r.json()).then((d) => setClients(d.data ?? []));
  }, []);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        description: fd.get("description") || null,
        status: fd.get("status"),
        priority: fd.get("priority"),
        dueDate: fd.get("dueDate") || null,
        clientId: fd.get("clientId") || null,
      }),
    });
    setSaving(false);
    if (!res.ok) { toast.error("Failed to create task"); return; }
    toast.success("Task created");
    setShowModal(false);
    fetchTasks();
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editTask) return;
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/tasks/${editTask.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        description: fd.get("description") || null,
        status: fd.get("status"),
        priority: fd.get("priority"),
        dueDate: fd.get("dueDate") || null,
        clientId: fd.get("clientId") || null,
      }),
    });
    setSaving(false);
    if (!res.ok) { toast.error("Failed to update task"); return; }
    toast.success("Task updated");
    setEditTask(null);
    fetchTasks();
  }

  async function updateStatus(id: string, status: string) {
    // Optimistic: move the card immediately, reconcile with the server after
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) toast.error("Failed to update task");
    fetchTasks();
  }

  function handleDrop(status: string) {
    if (dragTaskId) {
      const task = tasks.find((t) => t.id === dragTaskId);
      if (task && task.status !== status) updateStatus(dragTaskId, status);
    }
    setDragTaskId(null);
    setDragOverCol(null);
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (!res.ok) { toast.error("Failed to delete task"); return; }
    toast.success("Task deleted");
    setDeleteId(null);
    setEditTask(null);
    fetchTasks();
  }

  const TaskFormFields = ({ task }: { task?: Task }) => (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Title<span className="text-red-500 ml-0.5">*</span></label>
        <input name="title" defaultValue={task?.title} required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea name="description" defaultValue={task?.description ?? ""} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select name="status" defaultValue={task?.status ?? "TODO"} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
          <select name="priority" defaultValue={task?.priority ?? "MEDIUM"} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Due date</label>
          <input
            name="dueDate"
            type="date"
            defaultValue={task?.dueDate ? task.dueDate.substring(0, 10) : ""}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Client</label>
          <select name="clientId" defaultValue={task?.client?.id ?? ""} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">No client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
    </>
  );

  const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "DONE");

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Tasks</h1>
        <div className="flex items-center gap-2">
          <div className="flex border border-gray-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setView("table")}
              className={`p-2 transition-colors ${view === "table" ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"}`}
              title="Table view"
            >
              <List size={15} />
            </button>
            <button
              onClick={() => setView("kanban")}
              className={`p-2 transition-colors ${view === "kanban" ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"}`}
              title="Kanban view"
            >
              <LayoutGrid size={15} />
            </button>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus size={15} /> Add task
          </button>
        </div>
      </div>

      {/* Overdue banner */}
      {overdue.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 mb-4">
          <AlertCircle size={15} className="shrink-0" />
          <span>{overdue.length} overdue task{overdue.length !== 1 ? "s" : ""}</span>
        </div>
      )}

      {/* Filters */}
      {view === "table" && (
        <div className="flex flex-wrap gap-2 mb-4">
          <div className="flex gap-1.5">
            {["", ...STATUS_OPTIONS].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  statusFilter === s ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {s ? STATUS_LABELS[s] : "All status"}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {["", ...PRIORITY_OPTIONS].map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  priorityFilter === p ? "bg-gray-700 text-white border-gray-700" : "border-gray-200 text-gray-500 hover:bg-gray-50"
                }`}
              >
                {p ? PRIORITY_LABELS[p] : "All priority"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TABLE VIEW */}
      {view === "table" && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Client</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Priority</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Due</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-16 text-center">
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                          <CheckSquare size={22} className="text-gray-400" />
                        </div>
                        <p className="text-sm font-medium text-gray-700 mb-1">No tasks yet</p>
                        <p className="text-xs text-gray-400 mb-4">Create your first task to get started</p>
                        <button onClick={() => setShowModal(true)} className="text-sm text-blue-600 hover:underline">Add task</button>
                      </div>
                    </td>
                  </tr>
                )}
                {tasks.map((t) => {
                  const due = formatDueDate(t.dueDate, t.status === "DONE");
                  return (
                    <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-900">{t.title}</p>
                        {t.description && <p className="text-gray-400 text-xs mt-0.5 truncate max-w-xs">{t.description}</p>}
                      </td>
                      <td className="px-5 py-3 text-gray-500">{t.client?.name ?? "-"}</td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_BG[t.priority] ?? "bg-gray-50 text-gray-500"}`}>
                          <Flag size={10} className={PRIORITY_COLORS[t.priority]} />
                          {PRIORITY_LABELS[t.priority] ?? t.priority}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {due ? (
                          <span className={`text-xs font-medium flex items-center gap-1 ${due.overdue ? "text-red-600" : due.soon ? "text-amber-600" : "text-gray-500"}`}>
                            <Calendar size={11} />
                            {due.label}
                          </span>
                        ) : <span className="text-gray-300 text-xs">—</span>}
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={t.status}
                          onChange={(e) => updateStatus(t.id, e.target.value)}
                          className={`text-xs px-2 py-1 rounded-full font-medium border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${STATUS_COLORS[t.status] ?? ""}`}
                        >
                          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                        </select>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button onClick={() => setEditTask(t)} className="text-xs text-gray-400 hover:text-blue-600 transition-colors">Edit</button>
                          {deleteId === t.id ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-xs text-gray-500">Delete?</span>
                              <button onClick={() => handleDelete(t.id)} className="text-xs text-red-600 font-medium">Yes</button>
                              <button onClick={() => setDeleteId(null)} className="text-xs text-gray-400">No</button>
                            </span>
                          ) : (
                            <button onClick={() => setDeleteId(t.id)} className="text-xs text-gray-400 hover:text-red-500 transition-colors">Delete</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* KANBAN VIEW */}
      {view === "kanban" && (
        <div className="grid grid-cols-3 gap-4">
          {STATUS_OPTIONS.map((status) => {
            const col = tasks.filter((t) => t.status === status);
            const style = COLUMN_STYLES[status];
            return (
              <div
                key={status}
                onDragOver={(e) => { e.preventDefault(); setDragOverCol(status); }}
                onDragLeave={() => setDragOverCol((c) => (c === status ? null : c))}
                onDrop={() => handleDrop(status)}
                className={`rounded-xl p-3 border transition-colors ${
                  dragOverCol === status && dragTaskId
                    ? "bg-blue-50/60 border-blue-300 border-dashed"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <div className="flex items-center gap-2 mb-3 px-1">
                  <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                  <span className={`text-xs font-semibold uppercase tracking-wide ${style.header}`}>{STATUS_LABELS[status]}</span>
                  <span className="ml-auto text-xs text-gray-400 font-medium">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((t) => {
                    const due = formatDueDate(t.dueDate, t.status === "DONE");
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => { setDragTaskId(t.id); e.dataTransfer.effectAllowed = "move"; }}
                        onDragEnd={() => { setDragTaskId(null); setDragOverCol(null); }}
                        onClick={() => setEditTask(t)}
                        className={`bg-white rounded-lg border border-gray-200 p-3 cursor-grab active:cursor-grabbing hover:border-blue-300 hover:shadow-sm transition-all ${
                          dragTaskId === t.id ? "opacity-40 rotate-1" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <p className="text-sm font-medium text-gray-800 leading-snug">{t.title}</p>
                          <span className={`shrink-0 text-xs ${PRIORITY_COLORS[t.priority]}`} title={PRIORITY_LABELS[t.priority]}>
                            <Flag size={11} />
                          </span>
                        </div>
                        {t.description && <p className="text-xs text-gray-400 mb-2 line-clamp-2">{t.description}</p>}
                        <div className="flex items-center gap-2 flex-wrap">
                          {t.client && (
                            <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{t.client.name}</span>
                          )}
                          {due && (
                            <span className={`text-xs flex items-center gap-0.5 ${due.overdue ? "text-red-500" : due.soon ? "text-amber-500" : "text-gray-400"}`}>
                              <Calendar size={10} />{due.label}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {col.length === 0 && <div className="text-center py-6 text-xs text-gray-400">No tasks</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="bg-white rounded-xl border border-gray-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">New task</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <TaskFormFields />
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                  {saving ? "Saving..." : "Create task"}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editTask && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={(e) => { if (e.target === e.currentTarget) setEditTask(null); }}>
          <div className="bg-white rounded-xl border border-gray-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">Edit task</h2>
              <button onClick={() => setEditTask(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <form onSubmit={handleEdit} className="space-y-3">
              <TaskFormFields task={editTask} />
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                  {saving ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(editTask.id)}
                  className="border border-red-200 text-red-600 rounded-lg px-4 py-2 text-sm hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

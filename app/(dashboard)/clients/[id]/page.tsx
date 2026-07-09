"use client";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

type Client = { id: string; name: string; email: string | null; phone: string | null; company: string | null; notes: string | null; tasks: Task[] };
type Task = { id: string; title: string; status: string; createdAt: string };

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-gray-100 text-gray-600",
  IN_PROGRESS: "bg-blue-50 text-blue-700",
  DONE: "bg-green-50 text-green-700",
};

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [client, setClient] = useState<Client | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetch(`/api/clients/${id}`).then((r) => r.json()).then(setClient);
  }, [id]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/clients/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        email: fd.get("email") || null,
        phone: fd.get("phone") || null,
        company: fd.get("company") || null,
        notes: fd.get("notes") || null,
      }),
    });
    const data = await res.json();
    setClient((prev) => prev ? { ...prev, ...data } : data);
    setEditing(false);
  }

  async function handleDelete() {
    if (!confirm("Delete this client and all their tasks?")) return;
    await fetch(`/api/clients/${id}`, { method: "DELETE" });
    router.push("/clients");
  }

  if (!client) return <div className="p-8 text-sm text-gray-400">Loading...</div>;

  return (
    <div className="p-8 max-w-3xl">
      <Link href="/clients" className="text-sm text-gray-400 hover:text-gray-700 mb-4 inline-block">&larr; Clients</Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          {editing ? (
            <form onSubmit={handleSave} className="space-y-3">
              {[
                { name: "name", label: "Name", defaultValue: client.name, required: true },
                { name: "email", label: "Email", defaultValue: client.email ?? "" },
                { name: "phone", label: "Phone", defaultValue: client.phone ?? "" },
                { name: "company", label: "Company", defaultValue: client.company ?? "" },
              ].map(({ name, label, defaultValue, required }) => (
                <div key={name}>
                  <label className="block text-xs text-gray-500 mb-0.5">{label}</label>
                  <input name={name} defaultValue={defaultValue} required={required} className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              ))}
              <div>
                <label className="block text-xs text-gray-500 mb-0.5">Notes</label>
                <textarea name="notes" defaultValue={client.notes ?? ""} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="bg-blue-600 text-white text-sm px-4 py-1.5 rounded-lg hover:bg-blue-700">Save</button>
                <button type="button" onClick={() => setEditing(false)} className="text-sm text-gray-500 px-4 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50">Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="text-xl font-semibold text-gray-900 mb-1">{client.name}</h1>
              <div className="text-sm text-gray-500 space-y-0.5">
                {client.email && <p>{client.email}</p>}
                {client.phone && <p>{client.phone}</p>}
                {client.company && <p>{client.company}</p>}
                {client.notes && <p className="text-gray-400 mt-2 max-w-sm">{client.notes}</p>}
              </div>
            </>
          )}
        </div>
        {!editing && (
          <div className="flex gap-2">
            <button onClick={() => setEditing(true)} className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50">Edit</button>
            <button onClick={handleDelete} className="text-sm text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50">Delete</button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Tasks ({client.tasks.length})</h2>
        {client.tasks.length === 0 && <p className="text-sm text-gray-400">No tasks for this client</p>}
        <div className="space-y-2">
          {client.tasks.map((t) => (
            <div key={t.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
              <span className="text-sm text-gray-700">{t.title}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[t.status] ?? "bg-gray-100 text-gray-600"}`}>
                {t.status.replace("_", " ")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

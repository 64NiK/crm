"use client";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Users, Plus, X, Crown } from "lucide-react";

type Member = { id: string; name: string; email: string; role: string; createdAt: string };

export default function TeamPage() {
  const { data: session } = useSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);

  const isOwner = session?.user.role === "OWNER";

  async function fetchMembers() {
    const res = await fetch("/api/team");
    setMembers(await res.json());
  }

  useEffect(() => { fetchMembers(); }, []);

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: fd.get("name"), email: fd.get("email"), password: fd.get("password") }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { toast.error(data.error ?? "Failed to invite member"); return; }
    toast.success("Member added");
    setShowModal(false);
    fetchMembers();
  }

  async function handleRemove(id: string, name: string) {
    const res = await fetch("/api/team", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error ?? "Failed to remove member"); return; }
    toast.success(`Removed ${name}`);
    setRemoveId(null);
    fetchMembers();
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Team</h1>
          <p className="text-sm text-gray-400 mt-0.5">{members.length} member{members.length !== 1 ? "s" : ""}</p>
        </div>
        {isOwner && (
          <button
            onClick={() => setShowModal(true)}
            className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus size={15} /> Invite member
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="divide-y divide-gray-100">
          {members.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <Users size={22} className="text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-700 mb-1">No team members yet</p>
            </div>
          )}
          {members.map((m) => {
            const isMe = m.id === session?.user.id;
            return (
              <div key={m.id} className={`flex items-center gap-4 px-5 py-4 ${isMe ? "bg-blue-50/50" : ""}`}>
                <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <span className="text-sm font-semibold text-blue-600">{m.name[0].toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900">{m.name}</p>
                    {m.role === "OWNER" && (
                      <span className="inline-flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full font-medium">
                        <Crown size={10} /> Owner
                      </span>
                    )}
                    {isMe && <span className="text-xs text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-full">You</span>}
                  </div>
                  <p className="text-sm text-gray-400 truncate">{m.email}</p>
                </div>
                <p className="text-xs text-gray-400 shrink-0">
                  Joined {new Date(m.createdAt).toLocaleDateString()}
                </p>
                {isOwner && !isMe && m.role !== "OWNER" && (
                  <div className="shrink-0">
                    {removeId === m.id ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-xs text-gray-500">Remove?</span>
                        <button onClick={() => handleRemove(m.id, m.name)} className="text-xs text-red-600 font-medium">Yes</button>
                        <button onClick={() => setRemoveId(null)} className="text-xs text-gray-400">No</button>
                      </span>
                    ) : (
                      <button onClick={() => setRemoveId(m.id)} className="text-xs text-gray-400 hover:text-red-500 transition-colors">Remove</button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div className="bg-white rounded-xl border border-gray-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900">Invite member</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <form onSubmit={handleInvite} className="space-y-3">
              {[
                { name: "name", label: "Name", required: true },
                { name: "email", label: "Email", type: "email", required: true },
                { name: "password", label: "Temporary password", type: "password", required: true },
              ].map(({ name, label, type, required }) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}<span className="text-red-500 ml-0.5">*</span></label>
                  <input name={name} type={type ?? "text"} required={required} minLength={name === "password" ? 8 : undefined} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              ))}
              <p className="text-xs text-gray-400">They can change their password in Settings after signing in.</p>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                  {saving ? "Adding..." : "Add member"}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

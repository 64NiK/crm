"use client";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { User, Lock, Building2, Package, Tag, ChevronDown, ChevronUp, Trash2 } from "lucide-react";

type UserSettings = { name: string; email: string; companyName: string };
type CustomField = { id: string; label: string; fieldType: string; options: string | null; required: boolean };
type Category = { id: string; name: string; color: string; _count: { items: number } };

const PRESET_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#3b82f6", "#8b5cf6", "#f97316", "#06b6d4"];

export default function SettingsPage() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Inventory settings
  const [fields, setFields] = useState<CustomField[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showFields, setShowFields] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  // New field form
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");
  const [newFieldOptions, setNewFieldOptions] = useState("");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [savingField, setSavingField] = useState(false);

  // New category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0]);
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
    fetch("/api/inventory/fields").then((r) => r.json()).then(setFields);
    fetch("/api/inventory/categories").then((r) => r.json()).then(setCategories);
  }, []);

  async function handleProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: fd.get("name") }),
    });
    setProfileSaving(false);
    if (!res.ok) { toast.error("Failed to save"); return; }
    toast.success("Profile updated");
    setSettings((prev) => prev ? { ...prev, name: fd.get("name") as string } : prev);
  }

  async function handlePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const newPassword = fd.get("newPassword") as string;
    const confirm = fd.get("confirmPassword") as string;
    if (newPassword !== confirm) { toast.error("Passwords do not match"); return; }
    if (newPassword.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setPasswordSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: fd.get("currentPassword"), newPassword }),
    });
    const data = await res.json();
    setPasswordSaving(false);
    if (!res.ok) { toast.error(data.error ?? "Failed to update password"); return; }
    toast.success("Password updated");
    (e.target as HTMLFormElement).reset();
  }

  async function handleAddField() {
    if (!newFieldLabel.trim()) { toast.error("Label required"); return; }
    setSavingField(true);
    const res = await fetch("/api/inventory/fields", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: newFieldLabel, fieldType: newFieldType, options: newFieldOptions || null, required: newFieldRequired }),
    });
    setSavingField(false);
    if (!res.ok) { toast.error("Failed to add field"); return; }
    const field = await res.json();
    setFields((prev) => [...prev, field]);
    setNewFieldLabel(""); setNewFieldType("text"); setNewFieldOptions(""); setNewFieldRequired(false);
    toast.success("Field added");
  }

  async function handleDeleteField(id: string) {
    if (!confirm("Delete this custom field? Values on existing items will also be removed.")) return;
    await fetch(`/api/inventory/fields?id=${id}`, { method: "DELETE" });
    setFields((prev) => prev.filter((f) => f.id !== id));
    toast.success("Field deleted");
  }

  async function handleAddCategory() {
    if (!newCatName.trim()) { toast.error("Name required"); return; }
    setSavingCat(true);
    const res = await fetch("/api/inventory/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName, color: newCatColor }),
    });
    setSavingCat(false);
    if (!res.ok) { toast.error("Failed to add category"); return; }
    const cat = await res.json();
    setCategories((prev) => [...prev, { ...cat, _count: { items: 0 } }]);
    setNewCatName("");
    toast.success("Category added");
  }

  async function handleDeleteCategory(id: string) {
    if (!confirm("Delete this category? Items will be uncategorized.")) return;
    await fetch(`/api/inventory/categories?id=${id}`, { method: "DELETE" });
    setCategories((prev) => prev.filter((c) => c.id !== id));
    toast.success("Category deleted");
  }

  if (!settings) return <div className="p-8 text-sm text-gray-400">Loading...</div>;

  const Section = ({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) => (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center gap-2 mb-5 pb-4 border-b border-gray-100">
        <Icon size={16} className="text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-700">{title}</h2>
      </div>
      {children}
    </div>
  );

  const CollapsibleSection = ({ icon: Icon, title, open, onToggle, children }: {
    icon: React.ElementType; title: string; open: boolean; onToggle: () => void; children: React.ReactNode;
  }) => (
    <div className="bg-white rounded-xl border border-gray-200">
      <button onClick={onToggle} className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-gray-50 rounded-xl transition-colors">
        <div className="flex items-center gap-2">
          <Icon size={16} className="text-gray-500" />
          <span className="text-sm font-semibold text-gray-700">{title}</span>
        </div>
        {open ? <ChevronUp size={15} className="text-gray-400" /> : <ChevronDown size={15} className="text-gray-400" />}
      </button>
      {open && <div className="px-6 pb-6 border-t border-gray-100 pt-4">{children}</div>}
    </div>
  );

  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Settings</h1>

      <div className="space-y-5">
        {/* Profile */}
        <Section icon={User} title="Profile">
          <form onSubmit={handleProfile} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input name="name" defaultValue={settings.name} required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input value={settings.email} disabled className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed" />
              <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
            </div>
            <button type="submit" disabled={profileSaving} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {profileSaving ? "Saving..." : "Save profile"}
            </button>
          </form>
        </Section>

        {/* Password */}
        <Section icon={Lock} title="Password">
          <form onSubmit={handlePassword} className="space-y-4">
            {[
              { name: "currentPassword", label: "Current password" },
              { name: "newPassword", label: "New password" },
              { name: "confirmPassword", label: "Confirm new password" },
            ].map(({ name, label }) => (
              <div key={name}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input name={name} type="password" required minLength={name !== "currentPassword" ? 8 : undefined}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
            <button type="submit" disabled={passwordSaving} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {passwordSaving ? "Updating..." : "Update password"}
            </button>
          </form>
        </Section>

        {/* Company */}
        <Section icon={Building2} title="Company">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Company name</label>
            <input value={settings.companyName} disabled className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed" />
            <p className="text-xs text-gray-400 mt-1">Contact support to change your company name</p>
          </div>
        </Section>

        {/* Inventory: Custom Fields */}
        <CollapsibleSection icon={Package} title="Inventory custom fields" open={showFields} onToggle={() => setShowFields(!showFields)}>
          <div className="space-y-3 mb-4">
            {fields.length === 0 && <p className="text-sm text-gray-400">No custom fields yet</p>}
            {fields.map((f) => (
              <div key={f.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-700">{f.label}</span>
                  <span className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{f.fieldType}</span>
                  {f.required && <span className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">required</span>}
                </div>
                <button onClick={() => handleDeleteField(f.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Add field</p>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Field label"
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                className="col-span-2 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              />
              <select value={newFieldType} onChange={(e) => setNewFieldType(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                {["text", "number", "boolean", "select", "date"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={newFieldRequired} onChange={(e) => setNewFieldRequired(e.target.checked)} className="h-4 w-4" />
                Required
              </label>
              {newFieldType === "select" && (
                <input
                  placeholder="Options (comma-separated)"
                  value={newFieldOptions}
                  onChange={(e) => setNewFieldOptions(e.target.value)}
                  className="col-span-2 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              )}
            </div>
            <button onClick={handleAddField} disabled={savingField}
              className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {savingField ? "Adding..." : "Add field"}
            </button>
          </div>
        </CollapsibleSection>

        {/* Inventory: Categories */}
        <CollapsibleSection icon={Tag} title="Inventory categories" open={showCategories} onToggle={() => setShowCategories(!showCategories)}>
          <div className="space-y-3 mb-4">
            {categories.length === 0 && <p className="text-sm text-gray-400">No categories yet</p>}
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: c.color }} />
                  <span className="text-sm text-gray-700">{c.name}</span>
                  <span className="text-xs text-gray-400">{c._count.items} items</span>
                </div>
                <button onClick={() => handleDeleteCategory(c.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Add category</p>
            <input
              placeholder="Category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
            <div>
              <p className="text-xs text-gray-500 mb-2">Color</p>
              <div className="flex gap-2 flex-wrap">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setNewCatColor(color)}
                    className={`w-6 h-6 rounded-full transition-transform ${newCatColor === color ? "scale-125 ring-2 ring-offset-1 ring-gray-400" : "hover:scale-110"}`}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
            <button onClick={handleAddCategory} disabled={savingCat}
              className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {savingCat ? "Adding..." : "Add category"}
            </button>
          </div>
        </CollapsibleSection>
      </div>
    </div>
  );
}

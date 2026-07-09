"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Minus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

type Category = { id: string; name: string; color: string };
type CustomField = { id: string; label: string; fieldType: string; options: string | null };
type CustomValue = { id: string; value: string; fieldId: string; field: CustomField };
type HistoryEntry = { id: string; change: number; reason: string | null; createdAt: string; user: { name: string } };
type Item = {
  id: string; name: string; sku: string | null; description: string | null;
  quantity: number; minQuantity: number; unit: string; price: number | null;
  category: Category | null;
  customValues: CustomValue[];
  history: HistoryEntry[];
};

function StockBar({ quantity, minQuantity }: { quantity: number; minQuantity: number }) {
  const max = Math.max(minQuantity * 3, quantity, 10);
  const pct = Math.min(100, (quantity / max) * 100);
  const color = quantity <= minQuantity ? "bg-red-500" : quantity <= minQuantity * 1.5 ? "bg-amber-400" : "bg-green-500";
  return (
    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function InventoryItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  const [editing, setEditing] = useState(false);
  const [stockModal, setStockModal] = useState<"add" | "remove" | null>(null);
  const [stockAmount, setStockAmount] = useState("");
  const [stockReason, setStockReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    fetch(`/api/inventory/${id}`).then((r) => r.json()).then(setItem);
    fetch("/api/inventory/categories").then((r) => r.json()).then(setCategories);
  }, [id]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/inventory/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        sku: fd.get("sku") || null,
        description: fd.get("description") || null,
        quantity: parseInt(fd.get("quantity") as string) || 0,
        minQuantity: parseInt(fd.get("minQuantity") as string) || 0,
        unit: fd.get("unit"),
        price: fd.get("price") ? parseFloat(fd.get("price") as string) : null,
        categoryId: fd.get("categoryId") || null,
      }),
    });
    setSaving(false);
    if (!res.ok) { toast.error("Failed to save"); return; }
    const updated = await res.json();
    setItem((prev) => prev ? { ...prev, ...updated } : null);
    setEditing(false);
    toast.success("Item updated");
  }

  async function handleDelete() {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    toast.success("Item deleted");
    router.push("/inventory");
  }

  async function handleStockAdjust() {
    const amount = parseInt(stockAmount);
    if (!amount || amount === 0) { toast.error("Enter a valid amount"); return; }
    const change = stockModal === "remove" ? -Math.abs(amount) : Math.abs(amount);
    setSaving(true);
    const res = await fetch(`/api/inventory/${id}/stock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ change, reason: stockReason || null }),
    });
    setSaving(false);
    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error ?? "Failed to adjust stock");
      return;
    }
    toast.success(`Stock ${stockModal === "add" ? "added" : "removed"}`);
    setStockModal(null);
    setStockAmount("");
    setStockReason("");
    fetch(`/api/inventory/${id}`).then((r) => r.json()).then(setItem);
  }

  if (!item) return (
    <div className="p-8">
      <div className="animate-pulse space-y-4">
        <div className="h-6 bg-gray-200 rounded w-48" />
        <div className="h-40 bg-gray-200 rounded-xl" />
      </div>
    </div>
  );

  const isLowStock = item.quantity <= item.minQuantity;

  return (
    <div className="p-8">
      <Link href="/inventory" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 mb-5 transition-colors">
        <ArrowLeft size={14} /> Inventory
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Item info card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <div className="flex items-start justify-between mb-4">
              {editing ? (
                <form onSubmit={handleSave} className="w-full space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs text-gray-500 mb-1">Name *</label>
                      <input name="name" defaultValue={item.name} required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">SKU</label>
                      <input name="sku" defaultValue={item.sku ?? ""} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Unit</label>
                      <input name="unit" defaultValue={item.unit} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Quantity</label>
                      <input name="quantity" type="number" defaultValue={item.quantity} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Min quantity</label>
                      <input name="minQuantity" type="number" defaultValue={item.minQuantity} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Price per unit</label>
                      <input name="price" type="number" step="0.01" defaultValue={item.price ?? ""} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Category</label>
                      <select name="categoryId" defaultValue={item.category?.id ?? ""} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="">No category</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-gray-500 mb-1">Description</label>
                      <textarea name="description" rows={2} defaultValue={item.description ?? ""} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={saving} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                      {saving ? "Saving..." : "Save"}
                    </button>
                    <button type="button" onClick={() => setEditing(false)} className="border border-gray-300 text-gray-700 text-sm px-4 py-2 rounded-lg hover:bg-gray-50">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h1 className="text-xl font-semibold text-gray-900">{item.name}</h1>
                      {item.sku && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">{item.sku}</span>}
                      {isLowStock && <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">LOW STOCK</span>}
                    </div>
                    {item.category && (
                      <div className="flex items-center gap-1.5 mb-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: item.category.color }} />
                        <span className="text-sm text-gray-500">{item.category.name}</span>
                      </div>
                    )}
                    {item.price != null && <p className="text-sm text-gray-500">${item.price.toFixed(2)} per {item.unit}</p>}
                    {item.description && <p className="text-sm text-gray-400 mt-2">{item.description}</p>}
                  </div>
                  <div className="flex gap-2 ml-4">
                    <button onClick={() => setEditing(true)} className="flex items-center gap-1.5 text-sm border border-gray-300 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50">
                      <Pencil size={13} /> Edit
                    </button>
                    <button onClick={handleDelete} className="flex items-center gap-1.5 text-sm border border-red-200 text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50">
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Custom fields */}
          {item.customValues.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl p-6">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Custom fields</h2>
              <div className="grid grid-cols-2 gap-4">
                {item.customValues.map((cv) => (
                  <div key={cv.id}>
                    <p className="text-xs text-gray-400 mb-0.5">{cv.field.label}</p>
                    <p className="text-sm text-gray-700">
                      {cv.field.fieldType === "boolean" ? (cv.value === "true" ? "Yes" : "No") : cv.value || "-"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Stock card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Stock level</h2>
            <div className="mb-4">
              <div className="flex items-end gap-2 mb-1">
                <span className={`text-4xl font-bold ${isLowStock ? "text-amber-600" : "text-gray-900"}`}>{item.quantity}</span>
                <span className="text-gray-400 mb-1">{item.unit}</span>
              </div>
              <p className="text-xs text-gray-400 mb-3">Min: {item.minQuantity} {item.unit}</p>
              <StockBar quantity={item.quantity} minQuantity={item.minQuantity} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setStockModal("add")}
                className="flex items-center justify-center gap-1.5 bg-green-600 text-white text-sm py-2 rounded-lg hover:bg-green-700 transition-colors"
              >
                <Plus size={14} /> Add stock
              </button>
              <button
                onClick={() => setStockModal("remove")}
                className="flex items-center justify-center gap-1.5 bg-red-600 text-white text-sm py-2 rounded-lg hover:bg-red-700 transition-colors"
              >
                <Minus size={14} /> Remove
              </button>
            </div>
          </div>

          {/* History */}
          <div className="bg-white border border-gray-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Stock history</h2>
            {item.history.length === 0 ? (
              <p className="text-sm text-gray-400">No adjustments yet</p>
            ) : (
              <div className="space-y-3">
                {item.history.map((h) => (
                  <div key={h.id} className="flex items-start gap-3">
                    <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${h.change > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                      {h.change > 0 ? "+" : ""}{h.change}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-gray-600 truncate">{h.reason ?? "No reason given"}</p>
                      <p className="text-xs text-gray-400">{h.user.name} · {new Date(h.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stock adjust modal */}
      {stockModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-gray-200 w-full max-w-sm p-6 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              {stockModal === "add" ? "Add stock" : "Remove stock"}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                <input
                  type="number"
                  min="1"
                  value={stockAmount}
                  onChange={(e) => setStockAmount(e.target.value)}
                  placeholder="0"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason (optional)</label>
                <input
                  type="text"
                  value={stockReason}
                  onChange={(e) => setStockReason(e.target.value)}
                  placeholder="e.g. Restocked from supplier"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleStockAdjust}
                  disabled={saving}
                  className={`flex-1 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50 ${stockModal === "add" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                >
                  {saving ? "Saving..." : stockModal === "add" ? "Add" : "Remove"}
                </button>
                <button
                  onClick={() => { setStockModal(null); setStockAmount(""); setStockReason(""); }}
                  className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

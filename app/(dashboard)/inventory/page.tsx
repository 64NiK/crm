"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Package, LayoutGrid, List, AlertTriangle, Download, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/useDebounce";
import { Skeleton } from "@/components/Skeleton";
import Pagination from "@/components/Pagination";

type Category = { id: string; name: string; color: string };
type CustomField = { id: string; label: string; fieldType: string; options: string | null; required: boolean };
type Item = {
  id: string; name: string; sku: string | null; description: string | null;
  quantity: number; minQuantity: number; unit: string; price: number | null;
  category: Category | null;
  _count: { history: number };
};

function StockBar({ quantity, minQuantity }: { quantity: number; minQuantity: number }) {
  const max = Math.max(minQuantity * 3, quantity, 10);
  const pct = Math.min(100, (quantity / max) * 100);
  const color = quantity <= minQuantity
    ? "bg-red-500"
    : quantity <= minQuantity * 1.5
    ? "bg-amber-400"
    : "bg-green-500";
  return (
    <div className="h-1 bg-gray-100 rounded-full overflow-hidden mt-2">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function InventoryPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  const debouncedSearch = useDebounce(search, 300);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "18" });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (lowStockOnly) params.set("lowStock", "true");
    const res = await fetch(`/api/inventory?${params}`);
    const data = await res.json();
    setItems(data.data ?? []);
    setTotal(data.total ?? 0);
    setTotalPages(data.totalPages ?? 1);
    setLoading(false);
  }, [page, debouncedSearch, categoryFilter, lowStockOnly]);

  useEffect(() => { fetchItems(); }, [fetchItems]);
  useEffect(() => {
    fetch("/api/inventory/categories").then((r) => r.json()).then(setCategories);
    fetch("/api/inventory/fields").then((r) => r.json()).then(setCustomFields);
  }, []);

  useEffect(() => { setPage(1); }, [debouncedSearch, categoryFilter, lowStockOnly]);

  const lowStockCount = items.filter((i) => i.quantity <= i.minQuantity).length;
  const totalValue = items.reduce((sum, i) => sum + (i.price ?? 0) * i.quantity, 0);

  async function handleExport() {
    const res = await fetch("/api/inventory/export");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventory.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported to CSV");
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        sku: fd.get("sku") || null,
        description: fd.get("description") || null,
        quantity: parseInt(fd.get("quantity") as string) || 0,
        minQuantity: parseInt(fd.get("minQuantity") as string) || 0,
        unit: fd.get("unit") || "pcs",
        price: fd.get("price") ? parseFloat(fd.get("price") as string) : null,
        categoryId: fd.get("categoryId") || null,
        customValues: Object.entries(customValues).map(([fieldId, value]) => ({ fieldId, value })),
      }),
    });
    setSaving(false);
    if (!res.ok) { toast.error("Failed to create item"); return; }
    toast.success("Item created");
    setShowModal(false);
    setCustomValues({});
    fetchItems();
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Delete "${name}"?`)) return;
    const res = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Item deleted"); fetchItems(); }
    else toast.error("Failed to delete");
  }

  function renderCustomFieldInput(field: CustomField) {
    const val = customValues[field.id] ?? "";
    const set = (v: string) => setCustomValues((prev) => ({ ...prev, [field.id]: v }));
    switch (field.fieldType) {
      case "number": return <input type="number" value={val} onChange={(e) => set(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />;
      case "boolean": return <input type="checkbox" checked={val === "true"} onChange={(e) => set(e.target.checked ? "true" : "false")} className="h-4 w-4 text-blue-600" />;
      case "date": return <input type="date" value={val} onChange={(e) => set(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />;
      case "select": {
        const opts = (field.options ?? "").split(",").map((o) => o.trim()).filter(Boolean);
        return (
          <select value={val} onChange={(e) => set(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Select...</option>
            {opts.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        );
      }
      default: return <input type="text" value={val} onChange={(e) => set(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />;
    }
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Inventory</h1>
        <div className="flex gap-2">
          <button onClick={handleExport} className="flex items-center gap-1.5 text-sm border border-gray-300 text-gray-600 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors">
            <Download size={14} /> Export CSV
          </button>
          <button onClick={() => setShowModal(true)} className="flex items-center gap-1.5 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
            <Plus size={14} /> Add item
          </button>
        </div>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total items", value: total },
          { label: "Inventory value", value: `$${totalValue.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: "Low stock", value: lowStockCount, warn: lowStockCount > 0 },
        ].map(({ label, value, warn }) => (
          <div key={label} className={`bg-white rounded-xl border p-4 ${warn ? "border-amber-200" : "border-gray-200"}`}>
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className={`text-2xl font-semibold ${warn ? "text-amber-600" : "text-gray-900"}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 border border-gray-300 rounded-lg px-3 py-2 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button
          onClick={() => setLowStockOnly(!lowStockOnly)}
          className={`flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border transition-colors ${lowStockOnly ? "bg-amber-50 border-amber-300 text-amber-700" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
        >
          <AlertTriangle size={13} /> Low stock only
        </button>
        <div className="ml-auto flex border border-gray-200 rounded-lg overflow-hidden">
          <button onClick={() => setView("grid")} className={`px-3 py-2 ${view === "grid" ? "bg-gray-100" : "hover:bg-gray-50"}`}><LayoutGrid size={14} /></button>
          <button onClick={() => setView("table")} className={`px-3 py-2 ${view === "table" ? "bg-gray-100" : "hover:bg-gray-50"}`}><List size={14} /></button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className={view === "grid" ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-2"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className={view === "grid" ? "h-44 rounded-xl" : "h-14 rounded-lg"} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Package size={40} className="text-gray-300 mb-3" />
          <p className="text-gray-600 font-medium mb-1">No inventory items yet</p>
          <p className="text-gray-400 text-sm mb-4">Add your first item to start tracking stock</p>
          <button onClick={() => setShowModal(true)} className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700">Add item</button>
        </div>
      ) : view === "grid" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => router.push(`/inventory/${item.id}`)}
                className="bg-white border border-gray-200 rounded-xl p-5 cursor-pointer hover:shadow-md hover:border-blue-200 transition-all group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">{item.name}</p>
                    {item.sku && <span className="inline-block text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded mt-0.5">{item.sku}</span>}
                  </div>
                  {item.quantity <= item.minQuantity && (
                    <span className="ml-2 shrink-0 text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">LOW</span>
                  )}
                </div>
                {item.category && (
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: item.category.color }} />
                    <span className="text-xs text-gray-500">{item.category.name}</span>
                  </div>
                )}
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-2xl font-semibold text-gray-900">{item.quantity}</span>
                    <span className="text-sm text-gray-400 ml-1">{item.unit}</span>
                  </div>
                  {item.price != null && (
                    <span className="text-sm text-gray-500">${item.price.toFixed(2)}/unit</span>
                  )}
                </div>
                <StockBar quantity={item.quantity} minQuantity={item.minQuantity} />
              </div>
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {["Name", "SKU", "Category", "Qty", "Unit", "Price", "Status", ""].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <button onClick={() => router.push(`/inventory/${item.id}`)} className="font-medium text-gray-900 hover:text-blue-600 text-left">{item.name}</button>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{item.sku ?? "-"}</td>
                    <td className="px-4 py-3">
                      {item.category ? (
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ background: item.category.color }} />
                          <span className="text-gray-600">{item.category.name}</span>
                        </div>
                      ) : "-"}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{item.quantity}</td>
                    <td className="px-4 py-3 text-gray-500">{item.unit}</td>
                    <td className="px-4 py-3 text-gray-500">{item.price != null ? `$${item.price.toFixed(2)}` : "-"}</td>
                    <td className="px-4 py-3">
                      {item.quantity <= item.minQuantity
                        ? <span className="text-xs bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-medium">Low stock</span>
                        : <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full font-medium">OK</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleDelete(item.id, item.name)} className="text-xs text-red-500 hover:text-red-700">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </>
      )}

      {/* Add item modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl border border-gray-200 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h2 className="text-base font-semibold text-gray-900 mb-4">New inventory item</h2>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                    <input name="name" required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">SKU</label>
                    <input name="sku" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
                    <input name="unit" defaultValue="pcs" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Initial quantity</label>
                    <input name="quantity" type="number" defaultValue="0" min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Low stock threshold</label>
                    <input name="minQuantity" type="number" defaultValue="0" min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Price per unit</label>
                    <input name="price" type="number" step="0.01" min="0" placeholder="0.00" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                    <select name="categoryId" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">No category</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea name="description" rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                {customFields.length > 0 && (
                  <div className="border-t border-gray-100 pt-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Custom fields</p>
                    <div className="space-y-3">
                      {customFields.map((field) => (
                        <div key={field.id}>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            {field.label} {field.required && <span className="text-red-500">*</span>}
                          </label>
                          {renderCustomFieldInput(field)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button type="submit" disabled={saving} className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                    {saving ? "Saving..." : "Create item"}
                  </button>
                  <button type="button" onClick={() => { setShowModal(false); setCustomValues({}); }} className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

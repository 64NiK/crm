import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-green-100 text-green-700",
  UPDATE: "bg-blue-100 text-blue-700",
  DELETE: "bg-red-100 text-red-700",
};

export default async function ActivityPage() {
  const session = await getServerSession(authOptions);
  const logs = await prisma.activityLog.findMany({
    where: { companyId: session!.user.companyId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true } } },
  });

  return (
    <div className="p-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Activity log</h1>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {logs.length === 0 && <p className="px-5 py-8 text-center text-gray-400 text-sm">No activity yet</p>}
        <div className="divide-y divide-gray-100">
          {logs.map((log) => (
            <div key={log.id} className="flex items-center gap-4 px-5 py-3">
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${ACTION_COLORS[log.action] ?? "bg-gray-100 text-gray-600"}`}>
                {log.action}
              </span>
              <p className="text-sm text-gray-700 flex-1">{log.description}</p>
              <span className="text-xs text-gray-400 shrink-0">{log.user.name}</span>
              <span className="text-xs text-gray-400 shrink-0">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

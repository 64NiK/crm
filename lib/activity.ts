import { prisma } from "@/lib/prisma";

export async function logActivity({
  action,
  entityType,
  entityId,
  description,
  companyId,
  userId,
}: {
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  companyId: string;
  userId: string;
}) {
  await prisma.activityLog.create({
    data: { action, entityType, entityId, description, companyId, userId },
  });
}

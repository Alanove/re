"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdultRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";

const revokeSchema = z.object({
  deviceId: z.string().min(1),
});

export async function revokeAppDeviceAction(formData: FormData) {
  const { member } = await requireMember();
  if (!isAdultRole(member.role)) return;
  const parsed = revokeSchema.safeParse({ deviceId: formData.get("deviceId") });
  if (!parsed.success) return;
  await prisma.appDevice.updateMany({
    where: { id: parsed.data.deviceId, householdId: member.householdId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  revalidatePath("/settings/app");
}

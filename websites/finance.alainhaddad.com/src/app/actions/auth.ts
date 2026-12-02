"use server";

import { createHmac, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isDevAuthAllowedServer } from "@/lib/dev-auth";
import { seedHouseholdCategories } from "@/lib/seed-categories";
import { ensureMemberOwnPlace } from "@/lib/money-places";
import { requireMember, requireOwner, requireUser } from "@/lib/session";

const signupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  householdName: z.string().trim().min(1).max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

const inviteSchema = z.object({
  role: z.enum(["ADULT", "CHILD"]),
  email: z.string().trim().email().max(320).optional().or(z.literal("")),
});

const acceptInviteSchema = z.object({
  token: z.string().min(10),
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
});

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function signUpAction(formData: FormData): Promise<ActionResult> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    householdName: formData.get("householdName") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the name, email, and password." };
  }

  const householdCount = await prisma.household.count();
  if (householdCount > 0) {
    return { ok: false, error: "This household already exists. Ask for an invite link." };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });
  } catch {
    return { ok: false, error: "Could not create the account." };
  }

  if (parsed.data.householdName) {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (user) {
      await prisma.household.updateMany({
        where: { members: { some: { userId: user.id } } },
        data: { name: parsed.data.householdName },
      });
    }
  }

  redirect("/");
}

export async function signInAction(formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the email and password." };
  }

  try {
    await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });
  } catch {
    return { ok: false, error: "Wrong email or password." };
  }

  redirect("/");
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect("/login");
}

export async function devSignInAction(formData: FormData): Promise<ActionResult> {
  if (process.env.NODE_ENV !== "development") {
    return { ok: false, error: "Not available." };
  }
  const reqHeaders = await headers();
  if (!isDevAuthAllowedServer(reqHeaders)) {
    return { ok: false, error: "Dev login is only allowed on localhost in development." };
  }

  const requestedUserId = String(formData.get("userId") ?? "").trim();

  const targetUser = requestedUserId
    ? await prisma.user.findUnique({ where: { id: requestedUserId } })
    : (
        await prisma.member.findFirst({
          where: { role: "OWNER" },
          include: { user: true },
          orderBy: { createdAt: "asc" },
        })
      )?.user ?? (await prisma.user.findFirst({ orderBy: { createdAt: "asc" } }));

  if (!targetUser) {
    return { ok: false, error: "No users exist yet. Create a household via Sign up first." };
  }

  const ctx = await auth.$context;
  const session = await ctx.internalAdapter.createSession(targetUser.id);
  const signature = createHmac("sha256", ctx.secret).update(session.token).digest("base64");
  const signedToken = `${session.token}.${signature}`;

  const cookieDef = ctx.authCookies.sessionToken;
  const rawSameSite =
    typeof cookieDef.attributes.sameSite === "string"
      ? cookieDef.attributes.sameSite.toLowerCase()
      : "lax";
  const sameSite: "lax" | "strict" | "none" =
    rawSameSite === "strict" || rawSameSite === "none" ? rawSameSite : "lax";
  const cookieStore = await cookies();
  cookieStore.set(cookieDef.name, signedToken, {
    httpOnly: cookieDef.attributes.httpOnly ?? true,
    sameSite,
    path: cookieDef.attributes.path ?? "/",
    secure: cookieDef.attributes.secure ?? false,
    maxAge: ctx.sessionConfig.expiresIn,
  });

  redirect("/");
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  await requireUser();

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((issue) => issue.path[0] === "confirmPassword");
    return {
      ok: false,
      error: mismatch ? "New passwords do not match." : "Use at least 8 characters for the new password.",
    };
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return { ok: false, error: "Pick a new password that is different from the current one." };
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch {
    return { ok: false, error: "Current password is wrong, or the password could not be updated." };
  }

  return { ok: true };
}

export async function createInviteAction(formData: FormData): Promise<ActionResult & { url?: string }> {
  const { member } = await requireOwner();
  const parsed = inviteSchema.safeParse({
    role: formData.get("role"),
    email: formData.get("email") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, error: "Pick adult or child." };
  }

  const token = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  await prisma.invite.create({
    data: {
      householdId: member.householdId,
      token,
      role: parsed.data.role,
      email: parsed.data.email || null,
      createdById: member.userId,
      expiresAt,
    },
  });

  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return { ok: true, url: `${base}/join?token=${token}` };
}

export async function acceptInviteAction(formData: FormData): Promise<ActionResult> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the invite form." };
  }

  const invite = await prisma.invite.findUnique({ where: { token: parsed.data.token } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return { ok: false, error: "This invite is invalid or expired." };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });
  } catch {
    return { ok: false, error: "Could not create the account." };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    return { ok: false, error: "Account was not created." };
  }

  // If the first-signup hook incorrectly created a household (race), remove this user's membership first.
  await prisma.member.deleteMany({ where: { userId: user.id } });

  const joined = await prisma.$transaction(async (tx) => {
    const created = await tx.member.create({
      data: {
        householdId: invite.householdId,
        userId: user.id,
        role: invite.role,
        displayName: parsed.data.name,
      },
    });
    await tx.invite.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    });
    return created;
  });

  await ensureMemberOwnPlace(joined);

  await prisma.household.deleteMany({
    where: {
      members: { none: {} },
    },
  });

  redirect("/");
}

export async function ensureSeededCategories(householdId: string) {
  await seedHouseholdCategories(householdId);
}

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(320),
  syncOwnPlace: z.boolean().default(false),
});

export async function updateProfileAction(formData: FormData): Promise<ActionResult> {
  const { session, member } = await requireMember();
  const parsed = updateProfileSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    syncOwnPlace: formData.get("syncOwnPlace") === "on",
  });
  if (!parsed.success) {
    return { ok: false, error: "Check your name and email address." };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const currentEmail = session.user.email.toLowerCase();
  if (normalizedEmail !== currentEmail) {
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing && existing.id !== member.userId) {
      return { ok: false, error: "That email address is already in use." };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: member.userId },
      data: {
        name: parsed.data.displayName,
        email: normalizedEmail,
      },
    });
    await tx.member.update({
      where: { id: member.id },
      data: { displayName: parsed.data.displayName },
    });
    if (parsed.data.syncOwnPlace) {
      await tx.moneyPlace.updateMany({
        where: { memberId: member.id, householdId: member.householdId },
        data: { name: parsed.data.displayName },
      });
    }
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

const updateHouseholdSchema = z.object({
  name: z.string().trim().min(1).max(80),
  invoiceTaxPercent: z.coerce.number().min(0).max(50),
});

export async function updateHouseholdAction(formData: FormData): Promise<ActionResult> {
  const { member } = await requireOwner();
  const parsed = updateHouseholdSchema.safeParse({
    name: formData.get("name"),
    invoiceTaxPercent: formData.get("invoiceTaxPercent") || 0,
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the household name and tax percentage (0–50%)." };
  }

  await prisma.household.update({
    where: { id: member.householdId },
    data: {
      name: parsed.data.name,
      invoiceTaxBps: Math.round(parsed.data.invoiceTaxPercent * 100),
    },
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

const updateMemberSchema = z.object({
  memberId: z.string().min(1),
  displayName: z.string().trim().min(1).max(80),
  role: z.enum(["OWNER", "ADULT", "CHILD"]).optional(),
});

export async function updateMemberAction(formData: FormData): Promise<ActionResult> {
  const { member } = await requireOwner();
  const parsed = updateMemberSchema.safeParse({
    memberId: formData.get("memberId"),
    displayName: formData.get("displayName"),
    role: formData.get("role") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the member name and role." };
  }

  const target = await prisma.member.findFirst({
    where: { id: parsed.data.memberId, householdId: member.householdId },
  });
  if (!target) {
    return { ok: false, error: "Member not found." };
  }

  const nextRole =
    target.role === "OWNER"
      ? "OWNER"
      : parsed.data.role === "ADULT" || parsed.data.role === "CHILD"
        ? parsed.data.role
        : target.role;

  await prisma.$transaction([
    prisma.member.update({
      where: { id: target.id },
      data: { displayName: parsed.data.displayName, role: nextRole },
    }),
    prisma.user.update({
      where: { id: target.userId },
      data: { name: parsed.data.displayName },
    }),
  ]);

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function revokeInviteAction(formData: FormData): Promise<ActionResult> {
  const { member } = await requireOwner();
  const inviteId = String(formData.get("inviteId") ?? "");
  if (!inviteId) {
    return { ok: false, error: "Missing invite." };
  }
  await prisma.invite.deleteMany({
    where: { id: inviteId, householdId: member.householdId, usedAt: null },
  });
  revalidatePath("/settings/household");
  return { ok: true };
}

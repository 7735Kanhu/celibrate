import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { connectMongo } from "@/lib/mongodb";
import { User, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in to change your password" } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validated = ChangePasswordSchema.parse(body);

    await connectMongo();
    const user: any = await User.findByIdOrPrismaId(currentUser.id);
    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "User account not found" } },
        { status: 404 }
      );
    }

    const matchesCurrent = await bcrypt.compare(validated.currentPassword, user.password);
    if (!matchesCurrent) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_PASSWORD", message: "Current password is incorrect" } },
        { status: 400 }
      );
    }

    user.password = await bcrypt.hash(validated.newPassword, 10);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    try {
      await AuditLog.create({
        _id: crypto.randomUUID(),
        userId: currentUser.id,
        userName: user.name,
        userRole: user.role,
        action: "PASSWORD_CHANGED",
        entity: "User",
        entityId: currentUser.id,
      });
    } catch (logErr) {
      console.warn("AuditLog warning on change-password:", logErr);
    }

    return NextResponse.json({
      success: true,
      message: "Password changed successfully!",
    });
  } catch (error: any) {
    console.error("POST /api/auth/change-password error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: error.errors[0]?.message || "Validation failed" },
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update password" } },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectMongo } from "@/lib/mongodb";
import { User, AuditLog } from "@/models";
import { ResetPasswordSchema } from "@/lib/validations";

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = (searchParams.get("token") || "").trim();

    if (!token || token.length < 10) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: { code: "INVALID_TOKEN", message: "Reset token is missing or invalid." },
        },
        { status: 400 }
      );
    }

    await connectMongo();
    const tokenHash = hashToken(token);

    const user: any = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
      isActive: true,
    })
      .select("email role")
      .lean();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          error: {
            code: "TOKEN_EXPIRED",
            message: "This password reset link is invalid or has expired. Please request a new one.",
          },
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      valid: true,
      data: {
        emailMasked: maskEmail(user.email),
        role: user.role,
      },
    });
  } catch (error) {
    console.error("GET /api/auth/reset-password error:", error);
    return NextResponse.json(
      { success: false, valid: false, error: { code: "SERVER_ERROR", message: "Failed to verify reset link" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validated = ResetPasswordSchema.parse(body);

    await connectMongo();
    const tokenHash = hashToken(validated.token.trim());

    const user: any = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
      isActive: true,
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "TOKEN_EXPIRED",
            message: "This password reset link is invalid or has expired. Please request a new reset link.",
          },
        },
        { status: 400 }
      );
    }

    user.password = await bcrypt.hash(validated.password, 10);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    try {
      const userId = (user.prismaId as string) || String(user._id);
      await AuditLog.create({
        _id: crypto.randomUUID(),
        userId,
        userName: user.name,
        userRole: user.role,
        action: "PASSWORD_RESET_COMPLETED",
        entity: "User",
        entityId: userId,
        newValue: JSON.stringify({ email: user.email }),
      });
    } catch (logErr) {
      console.warn("AuditLog warning on reset-password:", logErr);
    }

    return NextResponse.json({
      success: true,
      data: {
        role: user.role,
      },
      message: "Password updated successfully! You can now sign in with your new password.",
    });
  } catch (error: any) {
    console.error("POST /api/auth/reset-password error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: error.errors[0]?.message || "Invalid input" },
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message: "Failed to reset password" },
      },
      { status: 500 }
    );
  }
}

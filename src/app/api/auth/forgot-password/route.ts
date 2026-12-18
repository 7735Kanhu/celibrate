import { NextResponse } from "next/server";
import crypto from "crypto";
import { connectMongo } from "@/lib/mongodb";
import { User, AuditLog } from "@/models";
import { ForgotPasswordSchema } from "@/lib/validations";
import { sendPasswordResetEmail } from "@/lib/mail";

const RESET_TOKEN_TTL_MINUTES = 30;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email } = ForgotPasswordSchema.parse(body);

    const normalizedEmail = email.toLowerCase().trim();
    await connectMongo();

    const user: any = await User.findOne({ email: normalizedEmail });

    // Always return a generic success message to prevent email enumeration
    const genericResponse = {
      success: true,
      message:
        "If an active account exists with that email address, we have sent password reset instructions.",
    };

    if (!user || !user.isActive) {
      return NextResponse.json(genericResponse);
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = expiresAt;
    await user.save();

    await sendPasswordResetEmail({
      userName: user.name,
      email: user.email,
      role: user.role,
      resetToken: rawToken,
      expiresMinutes: RESET_TOKEN_TTL_MINUTES,
    });

    try {
      await AuditLog.create({
        _id: crypto.randomUUID(),
        userId: (user.prismaId as string) || String(user._id),
        userName: user.name,
        userRole: user.role,
        action: "REQUESTED_PASSWORD_RESET",
        entity: "User",
        entityId: (user.prismaId as string) || String(user._id),
        newValue: JSON.stringify({ expiresAt: expiresAt.toISOString() }),
      });
    } catch (logErr) {
      console.warn("AuditLog warning on forgot-password:", logErr);
    }

    return NextResponse.json(genericResponse);
  } catch (error: any) {
    console.error("POST /api/auth/forgot-password error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: error.errors[0]?.message || "Invalid email address" },
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message: "Unable to process password reset request" },
      },
      { status: 500 }
    );
  }
}

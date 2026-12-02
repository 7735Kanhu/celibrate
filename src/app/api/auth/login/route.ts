import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Enquiry } from "@/models";
import { LoginSchema } from "@/lib/validations";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/auth";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = LoginSchema.parse(body);

    await connectMongo();
    const normalizedEmail = validatedData.email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { success: false, error: { code: "ACCOUNT_INACTIVE", message: "Your account has been deactivated. Please contact Venuza support." } },
        { status: 403 }
      );
    }

    const isPasswordValid = await bcrypt.compare(
      validatedData.password,
      user.password
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } },
        { status: 401 }
      );
    }

    const userId = (user.prismaId as string) || String(user._id);

    const token = signToken({
      userId,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const cookieStore = await cookies();
    cookieStore.set("celibrate_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && process.env.VERCEL === "1",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: "/",
    });

    // If customer, link any enquiries submitted with their email or phone
    if (user.role === "CUSTOMER") {
      try {
        const linkConditions: any[] = [
          { customerEmail: user.email },
          { customerEmail: normalizedEmail },
        ];
        if (user.phone) {
          linkConditions.push({ customerPhone: user.phone });
        }
        await Enquiry.updateMany(
          {
            $or: linkConditions,
            userId: { $ne: userId },
          },
          { $set: { userId } }
        );
      } catch (linkErr) {
        console.warn("Failed to relink enquiries on login:", linkErr);
      }
    }

    let redirectTo = "/profile";
    if (user.role === "ADMIN") {
      redirectTo = "/admin/dashboard";
    } else if (user.role === "VENUE_OWNER") {
      redirectTo = "/owner/dashboard";
    }

    return NextResponse.json({
      success: true,
      token,
      data: {
        token,
        user: {
          id: userId,
          name: user.name,
          email: user.email,
          role: user.role,
          city: user.city,
          phone: user.phone,
          ownerProfile: user.ownerProfile,
        },
        redirectTo,
      },
      message: "Logged in successfully",
    });
  } catch (error: any) {
    console.error("POST /api/auth/login error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Please check your input", details: error.errors } },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "Something went wrong during login" } },
      { status: 500 }
    );
  }
}

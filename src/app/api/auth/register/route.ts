import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Enquiry } from "@/models";
import { RegisterSchema } from "@/lib/validations";
import bcrypt from "bcryptjs";
import { signToken } from "@/lib/auth";
import { cookies } from "next/headers";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = RegisterSchema.parse(body);

    await connectMongo();
    const normalizedEmail = validatedData.email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(validatedData.password, 10);
    const userId = crypto.randomUUID();

    const user = await User.create({
      _id: userId,
      prismaId: userId,
      name: validatedData.name,
      email: normalizedEmail,
      phone: validatedData.phone,
      password: hashedPassword,
      city: validatedData.city,
      role: "CUSTOMER",
      isActive: true,
      isVerified: true,
    });

    // Link any previous enquiries matching email or phone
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
      console.warn("Failed to relink enquiries on registration:", linkErr);
    }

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

    return NextResponse.json(
      {
        success: true,
        token,
        user: { id: userId, name: user.name, email: user.email },
        message: "Registration successful",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/auth/register error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Something went wrong during registration" },
      { status: 500 }
    );
  }
}

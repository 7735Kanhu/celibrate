import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { ContactMessage } from "@/models";
import { ContactSchema } from "@/lib/validations";
import crypto from "crypto";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = ContactSchema.parse(body);

    await connectMongo();

    const contactId = crypto.randomUUID();
    const contactMessage = await ContactMessage.create({
      _id: contactId,
      name: validatedData.name,
      email: validatedData.email,
      phone: validatedData.phone,
      message: validatedData.message,
    });

    return NextResponse.json({
      success: true,
      message: "Thank you for reaching out! Our team will contact you shortly.",
      contactId: contactMessage._id,
    });
  } catch (error: any) {
    console.error("POST /api/contact error:", error);
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation failed", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Failed to send contact message" }, { status: 500 });
  }
}

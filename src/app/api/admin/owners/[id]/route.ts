import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Venue, Notification, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import mongoose from "mongoose";
import crypto from "crypto";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { id } = await params;
    const body = await request.json();
    const { status } = body; // APPROVED, REJECTED, SUSPENDED, PENDING_APPROVAL

    const conditions: any[] = [
      { "ownerProfile._id": id },
      { prismaId: id },
      { _id: id },
    ];
    if (mongoose.Types.ObjectId.isValid(id)) {
      conditions.push({ _id: new mongoose.Types.ObjectId(id) });
    }

    const user = await User.findOne({ $or: conditions });

    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue Owner not found" } },
        { status: 404 }
      );
    }

    const isApproving = status === "APPROVED";
    const isSuspending = status === "SUSPENDED";

    const oldStatus = user.ownerProfile?.status || "PENDING_APPROVAL";

    if (!user.ownerProfile) {
      user.ownerProfile = {
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        businessName: user.name,
        ownerName: user.name,
        phone: user.phone || "",
        email: user.email,
        city: user.city || "",
        status,
        verifiedAt: isApproving ? new Date() : null,
      } as any;
    } else {
      user.ownerProfile.status = status;
      if (isApproving) {
        user.ownerProfile.verifiedAt = new Date();
      }
    }

    user.isActive = !isSuspending;
    user.isVerified = isApproving;
    await user.save();

    const userId = (user.prismaId as string) || String(user._id);

    // If approved, approve pending venues
    if (isApproving) {
      await Venue.updateMany(
        {
          ownerId: { $in: [userId, user.prismaId, String(user._id)].filter(Boolean) as string[] },
          status: "PENDING",
        },
        { $set: { status: "APPROVED", isVerified: true } }
      );

      await Notification.create({
        _id: crypto.randomUUID(),
        userId,
        role: "VENUE_OWNER",
        title: "Account Approved!",
        message: "Congratulations! Your Celibrate venue owner account has been verified and approved. You can now publish and manage your venues.",
        link: "/owner/dashboard",
      });
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: `OWNER_${status}`,
      entity: "VenueOwnerProfile",
      entityId: id,
      oldValue: oldStatus,
      newValue: status,
    });

    return NextResponse.json({
      success: true,
      data: { owner: user.ownerProfile },
      message: `Owner account has been set to ${status}`,
    });
  } catch (error) {
    console.error("PATCH /api/admin/owners/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update owner status" } },
      { status: 500 }
    );
  }
}

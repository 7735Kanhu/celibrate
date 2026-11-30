import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Enquiry, Venue, Quotation, Booking } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    await connectMongo();

    const enquiry = await Enquiry.findByIdOrPrismaId(id);

    if (!enquiry) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Enquiry not found" } },
        { status: 404 }
      );
    }

    const venue = await Venue.findOne({ $or: [{ _id: enquiry.venueId }, { id: enquiry.venueId }] }).lean();

    // Role Permission Check
    if (currentUser) {
      if (currentUser.role === "CUSTOMER") {
        const isMatch =
          enquiry.userId === currentUser.id ||
          enquiry.userId === currentUser._id ||
          (currentUser.email && enquiry.customerEmail?.toLowerCase() === currentUser.email.toLowerCase()) ||
          (currentUser.phone && enquiry.customerPhone === currentUser.phone);

        if (!isMatch) {
          return NextResponse.json(
            { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
            { status: 403 }
          );
        }

        if (enquiry.userId !== currentUser.id) {
          enquiry.userId = currentUser.id;
          await enquiry.save();
        }
      }
      if (
        currentUser.role === "VENUE_OWNER" &&
        venue &&
        venue.ownerId !== currentUser.id &&
        venue.ownerId !== currentUser._id
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied: This enquiry belongs to another venue owner." } },
          { status: 403 }
        );
      }
    }

    const enqId = enquiry.prismaEnquiryId || String(enquiry._id);

    const [quotationsRaw, bookingRaw] = await Promise.all([
      Quotation.find({ enquiryId: enqId }).sort({ createdAt: -1 }).lean(),
      Booking.findOne({ enquiryId: enqId }).lean(),
    ]);

    const formattedEnquiry = {
      ...enquiry.toJSON(),
      id: enqId,
      venue: venue
        ? {
            ...venue,
            id: venue._id,
            city: { name: venue.cityId },
          }
        : { name: enquiry.venueName || "Venue", city: { name: "City" } },
      services: (enquiry.services || []).map((s: string) => ({ serviceName: s, name: s })),
      quotations: quotationsRaw.map((q: any) => ({ ...q, id: q._id })),
      booking: bookingRaw ? { ...bookingRaw, id: bookingRaw._id } : null,
    };

    return NextResponse.json({ success: true, data: { enquiry: formattedEnquiry } });
  } catch (error: any) {
    console.error("GET /api/enquiries/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch enquiry detail" } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Venue enquiries are managed by Admin only" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const enquiry = await Enquiry.findByIdOrPrismaId(id);

    if (!enquiry) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Enquiry not found" } },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { status, activityType, activityNote, followUp, siteVisit } = body;

    // 1. Update Status
    if (status && status !== enquiry.status) {
      enquiry.status = status;
      enquiry.statusHistory.unshift({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        status,
        note: activityNote || `Status updated to ${status} by ${currentUser.name}`,
        createdAt: new Date(),
      });
      enquiry.activities.unshift({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        type: "STATUS_CHANGE",
        note: `Status changed to ${status}`,
        userId: currentUser.id,
        userName: currentUser.name,
        createdAt: new Date(),
      });
    }

    // 2. Add Activity Note
    if (activityType && activityNote) {
      enquiry.activities.unshift({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        type: activityType,
        note: activityNote,
        userId: currentUser.id,
        userName: currentUser.name,
        createdAt: new Date(),
      });
    }

    // 3. Schedule Follow-up
    if (followUp) {
      enquiry.followUps.push({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        venueId: enquiry.venueId,
        customerName: enquiry.customerName,
        date: new Date(followUp.date),
        time: followUp.time || "11:00 AM",
        assignedToName: currentUser.name,
        note: followUp.note || "Follow up regarding venue requirements",
        status: "Pending",
        createdAt: new Date(),
      });
      enquiry.activities.unshift({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        type: "NOTE",
        note: `Scheduled follow-up on ${new Date(followUp.date).toLocaleDateString()} at ${followUp.time}: ${followUp.note}`,
        userId: currentUser.id,
        userName: currentUser.name,
        createdAt: new Date(),
      });
    }

    // 4. Schedule Site Visit
    if (siteVisit) {
      enquiry.siteVisits.push({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        venueId: enquiry.venueId,
        customerName: enquiry.customerName,
        date: new Date(siteVisit.date),
        time: siteVisit.time || "04:00 PM",
        assignedToName: currentUser.name,
        notes: siteVisit.notes || "Customer site visit inspection",
        status: "SCHEDULED",
        createdAt: new Date(),
      });
      enquiry.activities.unshift({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        type: "SITE_VISIT",
        note: `Scheduled site visit on ${new Date(siteVisit.date).toLocaleDateString()} at ${siteVisit.time}`,
        userId: currentUser.id,
        userName: currentUser.name,
        createdAt: new Date(),
      });
    }

    await enquiry.save();

    return NextResponse.json({
      success: true,
      data: { enquiry: enquiry.toJSON() },
      message: "Enquiry updated successfully",
    });
  } catch (error: any) {
    console.error("PATCH /api/enquiries/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update enquiry" } },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Enquiry, Booking, Venue, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();
    const { id } = await params;

    const customer = await User.findByIdOrPrismaId(id);

    if (!customer || customer.role !== "CUSTOMER") {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Customer not found" } },
        { status: 404 }
      );
    }

    const customerId = customer.prismaId || String(customer._id);
    const email = customer.email.toLowerCase();

    const enquiries = await Enquiry.find({
      $or: [{ userId: customerId }, { customerEmail: email }],
    })
      .sort({ createdAt: -1 })
      .lean();

    const venueIds = enquiries.map((e: any) => e.venueId);
    const venues = await Venue.find({ _id: { $in: venueIds } })
      .select("name cityId")
      .lean();
    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const enrichedEnquiries = enquiries.map((e: any) => ({
      ...e,
      id: e.prismaEnquiryId || String(e._id),
      venue: venueMap[e.venueId] || { name: e.venueName || "Venue", city: { name: "City" } },
    }));

    const bookings = await Booking.find({
      $or: [{ customerId }, { customerEmail: email }],
    })
      .sort({ eventDate: -1 })
      .lean();

    const enrichedBookings = bookings.map((b: any) => ({
      ...b,
      id: b._id,
      venue: { name: venueMap[b.venueId]?.name || "Venue" },
    }));

    return NextResponse.json({
      success: true,
      data: {
        customer: {
          id: customerId,
          _id: String(customer._id),
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          city: customer.city,
          isActive: customer.isActive,
          createdAt: customer.createdAt,
          enquiries: enrichedEnquiries,
        },
        bookings: enrichedBookings,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/customers/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch customer profile" } },
      { status: 500 }
    );
  }
}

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
    const { isActive } = body;

    const customer = await User.findByIdOrPrismaId(id);
    if (!customer) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Customer not found" } },
        { status: 404 }
      );
    }

    customer.isActive = Boolean(isActive);
    await customer.save();

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: isActive ? "ACTIVATED_CUSTOMER" : "DEACTIVATED_CUSTOMER",
      entity: "User",
      entityId: id,
      newValue: JSON.stringify({ isActive }),
    });

    const customerId = customer.prismaId || String(customer._id);

    return NextResponse.json({
      success: true,
      data: {
        customer: {
          id: customerId,
          name: customer.name,
          email: customer.email,
          isActive: customer.isActive,
        },
      },
      message: `Customer account ${isActive ? "activated" : "deactivated"} successfully`,
    });
  } catch (error) {
    console.error("PATCH /api/admin/customers/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update customer status" } },
      { status: 500 }
    );
  }
}

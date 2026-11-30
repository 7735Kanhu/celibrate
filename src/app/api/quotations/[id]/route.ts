import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Quotation, Venue, Enquiry } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    await connectMongo();

    const quotation = await Quotation.findOne({
      $or: [{ _id: id }, { quotationNumber: id }],
    }).lean();

    if (!quotation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Quotation not found" } },
        { status: 404 }
      );
    }

    const [venue, enquiry] = await Promise.all([
      Venue.findOne({ $or: [{ _id: quotation.venueId }, { id: quotation.venueId }] }).lean(),
      quotation.enquiryId ? Enquiry.findByIdOrPrismaId(quotation.enquiryId) : null,
    ]);

    // Role access check
    if (currentUser) {
      if (
        currentUser.role === "VENUE_OWNER" &&
        venue &&
        venue.ownerId !== currentUser.id &&
        venue.ownerId !== currentUser._id
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
          { status: 403 }
        );
      }
      if (
        currentUser.role === "CUSTOMER" &&
        quotation.customerId &&
        quotation.customerId !== currentUser.id &&
        quotation.customerId !== currentUser._id &&
        quotation.customerEmail?.toLowerCase() !== currentUser.email.toLowerCase()
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
          { status: 403 }
        );
      }
    }

    const formattedQuotation = {
      ...quotation,
      id: quotation._id,
      total: quotation.grandTotal,
      discount: quotation.discountAmount,
      tax: quotation.taxAmount,
      terms: quotation.termsAndConditions,
      venue: venue
        ? {
            ...venue,
            id: venue._id,
            city: { name: venue.cityId },
            images: (venue.images || []).filter((img: any) => img.isCover),
          }
        : { name: "Venue", city: { name: "City" } },
      items: (quotation.items || []).map((item: any) => ({
        ...item,
        id: item._id || item.id,
        name: item.description,
        total: item.totalPrice,
      })),
      enquiry: enquiry ? { ...enquiry.toJSON(), id: enquiry.prismaEnquiryId || String(enquiry._id) } : null,
    };

    return NextResponse.json({ success: true, data: { quotation: formattedQuotation } });
  } catch (error) {
    console.error("GET /api/quotations/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch quotation" } },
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
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const { status } = body;

    const quotation = await Quotation.findOne({ $or: [{ _id: id }, { quotationNumber: id }] });
    if (!quotation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Quotation not found" } },
        { status: 404 }
      );
    }

    quotation.status = status;
    await quotation.save();

    if (quotation.enquiryId && (status === "ACCEPTED" || status === "NEGOTIATION")) {
      const enq = await Enquiry.findByIdOrPrismaId(quotation.enquiryId);
      if (enq) {
        enq.status = status === "ACCEPTED" ? "ADVANCE_PENDING" : "NEGOTIATION";
        await enq.save();
      }
    }

    return NextResponse.json({
      success: true,
      data: { quotation: { ...quotation.toJSON(), id: quotation._id } },
      message: `Quotation status updated to ${status}`,
    });
  } catch (error) {
    console.error("PATCH /api/quotations/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update quotation" } },
      { status: 500 }
    );
  }
}

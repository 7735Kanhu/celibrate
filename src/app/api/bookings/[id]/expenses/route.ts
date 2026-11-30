import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Booking, Venue, Event, EventExpense } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const booking = await Booking.findOne({ $or: [{ _id: id }, { id }] });
    if (!booking) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } },
        { status: 404 }
      );
    }

    if (currentUser.role === "VENUE_OWNER") {
      const venue = await Venue.findOne({ $or: [{ _id: booking.venueId }, { id: booking.venueId }] });
      if (
        venue &&
        venue.ownerId !== currentUser.id &&
        venue.ownerId !== currentUser._id
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Unauthorized access to this booking" } },
          { status: 403 }
        );
      }
    }

    let eventDoc = await Event.findOne({ bookingId: booking._id });
    if (!eventDoc) {
      eventDoc = await Event.create({
        _id: crypto.randomUUID(),
        bookingId: booking._id,
        venueId: booking.venueId,
        eventType: booking.eventType,
        eventDate: booking.eventDate,
        guestCount: booking.guestCount,
      });
    }

    const body = await request.json();
    const { category, title, description, amount, paidTo, date } = body;
    const desc = title || description;

    if (!category || !desc || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_INPUT", message: "Category, description, and valid positive amount are required" } },
        { status: 400 }
      );
    }

    const expenseId = crypto.randomUUID();
    const expense = await EventExpense.create({
      _id: expenseId,
      eventId: eventDoc._id,
      bookingId: booking._id,
      venueId: booking.venueId,
      category,
      description: desc,
      amount: Number(amount),
      recordedByName: paidTo ? `${currentUser.name} (Paid to ${paidTo})` : currentUser.name,
      date: date ? new Date(date) : new Date(),
    });

    return NextResponse.json({
      success: true,
      data: { expense: { ...expense.toJSON(), id: expense._id } },
      message: "Expense recorded successfully",
    });
  } catch (error: any) {
    console.error("POST /api/bookings/[id]/expenses error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to record expense" } },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const expenseId = searchParams.get("expenseId");

    if (!expenseId) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "Expense ID is required" } },
        { status: 400 }
      );
    }

    await EventExpense.findOneAndDelete({ $or: [{ _id: expenseId }, { id: expenseId }] });

    return NextResponse.json({
      success: true,
      message: "Expense deleted successfully",
    });
  } catch (error: any) {
    console.error("DELETE /api/bookings/[id]/expenses error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to delete expense" } },
      { status: 500 }
    );
  }
}

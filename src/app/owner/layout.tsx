import { getCurrentUser } from "@/lib/auth";
import { connectMongo } from "@/lib/mongodb";
import { Venue } from "@/models";
import OwnerLayoutClient from "@/components/owner/OwnerLayoutClient";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  // If unauthenticated or accessing public owner registration, render children directly
  if (!user || (user.role !== "VENUE_OWNER" && user.role !== "ADMIN")) {
    return <>{children}</>;
  }

  // Reuse venues already loaded in getCurrentUser for VENUE_OWNER; only query all if ADMIN
  let venues = (user.venues || []).map((v: any) => ({
    id: String(v.id),
    name: v.name,
    slug: v.slug,
    status: v.status,
  }));

  if (user.role === "ADMIN") {
    await connectMongo();
    const rawVenues = await Venue.find({ isArchived: { $ne: true } })
      .select("_id name slug status")
      .sort({ createdAt: -1 })
      .lean();

    venues = rawVenues.map((v: any) => ({
      id: String(v._id),
      name: v.name,
      slug: v.slug,
      status: v.status,
    }));
  }

  return (
    <OwnerLayoutClient
      ownerUser={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        ownerProfile: user.ownerProfile
          ? {
              id: user.ownerProfile.id,
              businessName: user.ownerProfile.businessName,
              status: user.ownerProfile.status,
            }
          : undefined,
      }}
      venues={venues}
      currentVenue={venues[0]}
    >
      {children}
    </OwnerLayoutClient>
  );
}

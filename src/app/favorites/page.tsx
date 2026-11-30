import { Metadata } from "next";
import { connectMongo } from "@/lib/mongodb";
import { Favorite, Venue } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import Link from "next/link";
import { Heart, Search } from "lucide-react";
import VenueCard from "@/components/ui/VenueCard";

export const metadata: Metadata = {
  title: "My Favorites | Celibrate",
};

export default async function FavoritesPage() {
  const user = await getCurrentUser();
  const userId = user?.id;

  let favorites: any[] = [];
  if (userId) {
    await connectMongo();
    const userIds = [userId, user?._id].filter(Boolean);
    const favs = await Favorite.find({ userId: { $in: userIds } })
      .sort({ createdAt: -1 })
      .lean();

    const venueIds = favs.map((f: any) => f.venueId);
    const venues = await Venue.find({ _id: { $in: venueIds } }).lean();
    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    favorites = favs.map((f: any) => {
      const v = venueMap[f.venueId];
      return {
        ...f,
        id: f._id,
        venue: v
          ? {
              ...v,
              id: v._id,
              type: v.venueType,
              startingPrice: v.rentPerDay,
              city: { name: v.cityId },
              images: (v.images || []).map((img: any) => ({
                ...img,
                id: img._id,
                isPrimary: img.isCover,
              })),
            }
          : null,
      };
    }).filter((f: any) => f.venue);
  }

  return (
    <div className="bg-gray-50 min-h-screen py-8 md:py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Favorite Venues</h1>
          <p className="text-gray-600">Venues you've saved for your upcoming celebrations.</p>
        </div>

        {!userId ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <div className="w-20 h-20 bg-pink-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="w-10 h-10 text-brand-300" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-3">Sign in to view your favorites</h2>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              Please log in to save venues, compare pricing, and manage your wishlist.
            </p>
            <Link href="/login" className="btn-primary inline-flex items-center gap-2">
              Sign In / Register
            </Link>
          </div>
        ) : favorites.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <div className="w-20 h-20 bg-pink-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="w-10 h-10 text-brand-300" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-3">You haven't saved any venues yet</h2>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              Tap the heart icon on any venue to save it to your favorites list so you can easily compare them later.
            </p>
            <Link href="/venues" className="btn-primary inline-flex items-center gap-2">
              <Search className="w-5 h-5" /> Explore Venues
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {favorites.map((fav) => (
              <VenueCard key={fav.id} venue={fav.venue} isFavorite={true} />
            ))}
          </div>
        )}

      </div>
    </div>
  );
}

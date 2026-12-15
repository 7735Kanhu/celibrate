import { Metadata } from "next";
import { connectMongo } from "@/lib/mongodb";
import { getCachedCities } from "@/lib/data-cache";
import { Venue } from "@/models";
import VenueFilters from "@/components/venues/VenueFilters";
import VenueCard from "@/components/ui/VenueCard";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Search Venues | Venuza",
  description: "Find and compare the best event venues, kalyan mandaps, and hotels.",
};

export default async function VenuesPage(props: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const searchParams = await props.searchParams;
  const { city, area, venueType, guestCapacity, minPrice, maxPrice, amenities, search, sort, page: pageStr } = searchParams;

  const page = parseInt(pageStr || "1", 10);
  const limit = 12;
  const skip = (page - 1) * limit;

  const [, cities] = await Promise.all([connectMongo(), getCachedCities()]);

  const query: any = { isArchived: { $ne: true } };

  if (venueType) query.venueType = venueType;
  
  if (guestCapacity) {
    const cap = parseInt(guestCapacity, 10);
    if (!isNaN(cap)) query.maxCapacity = { $gte: cap };
  }
  
  if (minPrice || maxPrice) {
    query.rentPerDay = {};
    if (minPrice) query.rentPerDay.$gte = parseFloat(minPrice);
    if (maxPrice) query.rentPerDay.$lte = parseFloat(maxPrice);
  }
  
  if (search) {
    const regex = new RegExp(search, "i");
    query.$or = [{ name: regex }, { description: regex }, { address: regex }];
  }
  
  if (amenities) {
    const amenityList = amenities.split(",");
    if (amenityList.length > 0) {
      query["amenities.name"] = { $in: amenityList };
    }
  }

  const cityMap: Record<string, any> = {};
  cities.forEach((c: any) => {
    cityMap[c._id] = c;
    cityMap[c.slug] = c;
    cityMap[c.name.toLowerCase()] = c;
  });

  if (city) {
    const matched = cityMap[city.toLowerCase()];
    if (matched) {
      const cityTokens = [matched._id, matched.id, matched.slug, matched.name].filter(Boolean);
      const cityFilter = {
        $or: [
          { cityId: { $in: cityTokens } },
          { cityName: new RegExp(`^${matched.name}$`, "i") },
        ],
      };
      query.$and = [...(query.$and || []), cityFilter];
    } else {
      query.cityId = city;
    }
  }

  if (area) {
    query.areaId = area;
  }

  let sortOption: any = { rating: -1 };
  if (sort === "price-low") sortOption = { rentPerDay: 1 };
  else if (sort === "price-high") sortOption = { rentPerDay: -1 };
  else if (sort === "popular") sortOption = { reviewCount: -1 };
  else if (sort === "newest") sortOption = { createdAt: -1 };

  const [rawVenues, total] = await Promise.all([
    Venue.find(query)
      .select("_id name slug venueType type maxCapacity capacity rentPerDay startingPrice pricePerPlateVeg rating reviewCount cityId cityName areaId address coverImage images isFeatured isVerified")
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Venue.countDocuments(query),
  ]);

  const venues = rawVenues.map((v: any) => {
    const c = cityMap[v.cityId] || { name: v.cityName || v.cityId, id: v.cityId };
    return {
      id: String(v._id),
      name: v.name,
      slug: v.slug,
      type: v.venueType || v.type || "Banquet Hall",
      capacity: v.maxCapacity || v.capacity || 500,
      rating: v.rating ?? 4.5,
      reviewCount: v.reviewCount ?? 0,
      address: v.address || "",
      isFeatured: Boolean(v.isFeatured),
      isVerified: Boolean(v.isVerified),
      startingPrice: v.rentPerDay || v.startingPrice || 50000,
      cityName: c.name || v.cityId,
      city: { id: c._id || c.id || v.cityId, name: c.name || v.cityId },
      images: (v.images || []).slice(0, 3).map((img: any) => ({
        id: String(img._id || img.id || ""),
        url: img.url,
        isPrimary: Boolean(img.isCover || img.isPrimary),
      })),
    };
  });

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="bg-gray-50 min-h-screen pt-8 pb-20">
      <div className="container mx-auto px-4">
        
        {/* Breadcrumb & Header */}
        <div className="mb-8">
          <div className="text-sm text-gray-500 mb-2">
            <Link href="/" className="hover:text-brand-500">Home</Link> &gt; <span className="text-gray-900">Search Venues</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {city ? `Event Venues in ${city.charAt(0).toUpperCase() + city.slice(1)}` : "Explore Event Venues"}
          </h1>
          <p className="text-gray-600">{total} venues found</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Sidebar - Filters */}
          <div className="w-full lg:w-1/4">
            <div className="hidden lg:block">
              <VenueFilters />
            </div>
          </div>

          {/* Right Content - Results */}
          <div className="w-full lg:w-3/4">
            {/* Active filters & Sort */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {city && <span className="px-3 py-1 bg-brand-50 text-brand-600 text-xs font-semibold rounded-full border border-brand-100">{city}</span>}
                {venueType && <span className="px-3 py-1 bg-brand-50 text-brand-600 text-xs font-semibold rounded-full border border-brand-100">{venueType}</span>}
                {guestCapacity && <span className="px-3 py-1 bg-brand-50 text-brand-600 text-xs font-semibold rounded-full border border-brand-100">{guestCapacity}+ Guests</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700">Sort by:</span>
                <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-brand-500">
                  <option value="recommended">Recommended</option>
                  <option value="popular">Most Popular</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating">Rating</option>
                </select>
              </div>
            </div>

            {/* Venues Grid */}
            {venues.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {venues.map((venue: any) => (
                  <VenueCard key={venue.id} venue={venue} />
                ))}
              </div>
            ) : (
              <div className="bg-white p-12 rounded-2xl border border-gray-200 text-center">
                <h3 className="text-xl font-bold text-gray-900 mb-2">No venues found</h3>
                <p className="text-gray-500 mb-6">We couldn't find any venues matching your current filters.</p>
                <Link href="/venues" className="btn-primary">
                  Clear All Filters
                </Link>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex justify-center items-center gap-2">
                {Array.from({ length: totalPages }).map((_, i) => (
                  <Link 
                    key={i} 
                    href={`/venues?${new URLSearchParams({...searchParams as any, page: (i + 1).toString()}).toString()}`}
                    className={`w-10 h-10 flex items-center justify-center rounded-xl font-medium transition-colors ${page === i + 1 ? 'bg-brand-500 text-white shadow-soft' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}
                  >
                    {i + 1}
                  </Link>
                ))}
              </div>
            )}
            
          </div>
        </div>
      </div>
    </div>
  );
}

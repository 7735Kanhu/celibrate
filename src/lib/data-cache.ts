import { unstable_cache } from "next/cache";
import { connectMongo } from "@/lib/mongodb";
import { City, EventCategory, Venue } from "@/models";

const VENUE_CARD_SELECT =
  "_id name slug venueType type maxCapacity capacity rentPerDay startingPrice pricePerPlateVeg pricePerPlateNonVeg rating reviewCount cityId cityName areaId address coverImage images isFeatured isVerified";

function formatCardVenue(v: any, cityMap: Record<string, any>) {
  const c = cityMap[v.cityId] || { name: v.cityName || v.cityId, id: v.cityId, slug: v.cityId, areas: [] };
  const matchingArea = c.areas?.find(
    (a: any) => a._id === v.areaId || a.id === v.areaId || a.slug === v.areaId
  );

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
    startingPrice:
      v.rentPerDay ||
      v.startingPrice ||
      (v.pricePerPlateVeg ? v.pricePerPlateVeg * 100 : 50000),
    cityName: c.name || v.cityId,
    city: {
      id: String(c._id || c.id || v.cityId),
      name: c.name || v.cityId,
      slug: c.slug || v.cityId,
    },
    area: matchingArea
      ? {
          id: String(matchingArea._id || matchingArea.id),
          name: matchingArea.name,
          slug: matchingArea.slug,
        }
      : null,
    images: (v.images || []).slice(0, 3).map((img: any) => ({
      id: String(img._id || img.id || ""),
      url: img.url,
      isPrimary: Boolean(img.isCover || img.isPrimary),
    })),
  };
}

export const getCachedCities = unstable_cache(
  async () => {
    try {
      const conn = await connectMongo();
      if (!conn) return [];
      const rawCities = await City.find().sort({ isPopular: -1, venueCount: -1 }).lean();
      return rawCities.map((c: any) => ({
        _id: String(c._id),
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        image: c.image || `/images/cities/${c.slug}.jpg`,
        venueCount: c.venueCount ?? 0,
        isPopular: Boolean(c.isPopular),
        areas: (c.areas || []).map((a: any) => ({
          _id: String(a._id || a.id || ""),
          id: String(a._id || a.id || ""),
          name: a.name,
          slug: a.slug,
        })),
      }));
    } catch (err) {
      console.warn("getCachedCities fallback:", err);
      return [];
    }
  },
  ["celibrate-cities-v1"],
  { revalidate: 120, tags: ["cities"] }
);

export const getCachedCategories = unstable_cache(
  async () => {
    try {
      const conn = await connectMongo();
      if (!conn) return [];
      const rawCategories = await EventCategory.find().sort({ name: 1 }).lean();
      return rawCategories.map((c: any) => ({
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        description: c.description || "",
        image: c.image || `/images/categories/${c.slug}.jpg`,
      }));
    } catch (err) {
      console.warn("getCachedCategories fallback:", err);
      return [];
    }
  },
  ["celibrate-categories-v1"],
  { revalidate: 120, tags: ["categories"] }
);

export const getCachedHomeData = unstable_cache(
  async () => {
    try {
      const conn = await connectMongo();
      if (!conn) return { categories: [], popularVenues: [], cities: [] };

      const [categoriesRaw, popularVenuesRaw, allCities] = await Promise.all([
        EventCategory.find().limit(8).lean(),
        Venue.find({ isFeatured: true, isArchived: { $ne: true } })
          .select(VENUE_CARD_SELECT)
          .limit(6)
          .lean(),
        City.find().sort({ isPopular: -1, venueCount: -1 }).lean(),
      ]);

      const cityMap: Record<string, any> = {};
      allCities.forEach((c: any) => {
        cityMap[String(c._id)] = c;
        cityMap[c.slug] = c;
        cityMap[c.name.toLowerCase()] = c;
      });

      return {
        categories: categoriesRaw.map((c: any) => ({
          id: String(c._id),
          name: c.name,
          slug: c.slug,
          description: c.description || "",
          image: c.image || `/images/categories/${c.slug}.jpg`,
        })),
        popularVenues: popularVenuesRaw.map((v: any) => formatCardVenue(v, cityMap)),
        cities: allCities.slice(0, 6).map((c: any) => ({
          id: String(c._id),
          name: c.name,
          slug: c.slug,
          image: c.image || `/images/cities/${c.slug}.jpg`,
          venueCount: c.venueCount ?? 0,
        })),
      };
    } catch (err) {
      console.warn("getCachedHomeData fallback:", err);
      return { categories: [], popularVenues: [], cities: [] };
    }
  },
  ["venuza-home-v1"],
  { revalidate: 60, tags: ["home", "venues", "cities", "categories"] }
);

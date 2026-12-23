import { unstable_cache } from "next/cache";
import { connectMongo } from "@/lib/mongodb";
import { City, EventCategory, Venue, BlogPost } from "@/models";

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

/**
 * Count active (non-archived) venues grouped by canonical city _id,
 * matching venues stored by cityId (_id, slug, or name) or cityName.
 */
export async function getCityVenueCountMap(allCities: any[]): Promise<Record<string, number>> {
  const cityLookup: Record<string, string> = {};
  allCities.forEach((c: any) => {
    const canonicalId = String(c._id || c.id);
    cityLookup[canonicalId] = canonicalId;
    if (c.id) cityLookup[String(c.id)] = canonicalId;
    if (c.slug) cityLookup[String(c.slug).toLowerCase()] = canonicalId;
    if (c.name) cityLookup[String(c.name).toLowerCase()] = canonicalId;
  });

  const rawVenues = await Venue.find({ isArchived: { $ne: true } })
    .select("cityId cityName")
    .lean();

  const counts: Record<string, number> = {};
  rawVenues.forEach((v: any) => {
    const cityIdStr = v.cityId ? String(v.cityId) : "";
    const keyById = cityIdStr
      ? cityLookup[cityIdStr] || cityLookup[cityIdStr.toLowerCase()]
      : undefined;
    const keyByName = v.cityName
      ? cityLookup[String(v.cityName).toLowerCase()]
      : undefined;
    const matchedCityId = keyById || keyByName;
    if (matchedCityId) {
      counts[matchedCityId] = (counts[matchedCityId] || 0) + 1;
    }
  });

  return counts;
}

const _cachedCities = unstable_cache(
  async () => {
    const conn = await connectMongo();
    if (!conn) {
      throw new Error("MongoDB unavailable while loading cities");
    }
    const rawCities = await City.find().sort({ isPopular: -1, name: 1 }).lean();
    const countsByCity = await getCityVenueCountMap(rawCities);

    return rawCities
      .map((c: any) => ({
        _id: String(c._id),
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        image: c.image || `/images/cities/${c.slug}.jpg`,
        venueCount: countsByCity[String(c._id)] ?? 0,
        isPopular: Boolean(c.isPopular),
        areas: (c.areas || []).map((a: any) => ({
          _id: String(a._id || a.id || ""),
          id: String(a._id || a.id || ""),
          name: a.name,
          slug: a.slug,
        })),
      }))
      .sort((a, b) => {
        if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
        return b.venueCount - a.venueCount;
      });
  },
  ["celibrate-cities-v2"],
  { revalidate: 60, tags: ["cities", "venues"] }
);

export async function getCachedCities() {
  try {
    return await _cachedCities();
  } catch (err) {
    console.warn("getCachedCities fallback:", err);
    return [];
  }
}

const _cachedCategories = unstable_cache(
  async () => {
    const conn = await connectMongo();
    if (!conn) {
      throw new Error("MongoDB unavailable while loading categories");
    }
    const rawCategories = await EventCategory.find().sort({ name: 1 }).lean();
    return rawCategories.map((c: any) => ({
      id: String(c._id),
      name: c.name,
      slug: c.slug,
      description: c.description || "",
      image: c.image || `/images/categories/${c.slug}.jpg`,
    }));
  },
  ["celibrate-categories-v1"],
  { revalidate: 120, tags: ["categories"] }
);

export async function getCachedCategories() {
  try {
    return await _cachedCategories();
  } catch (err) {
    console.warn("getCachedCategories fallback:", err);
    return [];
  }
}

const _cachedHomeData = unstable_cache(
  async () => {
    const conn = await connectMongo();
    if (!conn) {
      throw new Error("MongoDB unavailable while loading home data");
    }

    const [categoriesRaw, popularVenuesRaw, allCities, blogPostsRaw] = await Promise.all([
      EventCategory.find().limit(8).lean(),
      Venue.find({ isFeatured: true, isArchived: { $ne: true } })
        .select(VENUE_CARD_SELECT)
        .limit(6)
        .lean(),
      City.find().sort({ isPopular: -1, venueCount: -1 }).lean(),
      BlogPost.find({ $or: [{ isPublished: true }, { isPublished: { $exists: false } }] })
        .select("_id title slug excerpt image category author readTime createdAt")
        .sort({ createdAt: -1 })
        .limit(3)
        .lean(),
    ]);

    const cityMap: Record<string, any> = {};
    allCities.forEach((c: any) => {
      cityMap[String(c._id)] = c;
      cityMap[c.slug] = c;
      cityMap[c.name.toLowerCase()] = c;
    });

    const countsByCity = await getCityVenueCountMap(allCities);

    return {
      categories: categoriesRaw.map((c: any) => ({
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        description: c.description || "",
        image: c.image || `/images/categories/${c.slug}.jpg`,
      })),
      popularVenues: popularVenuesRaw.map((v: any) => formatCardVenue(v, cityMap)),
      cities: allCities
        .map((c: any) => ({
          id: String(c._id),
          name: c.name,
          slug: c.slug,
          image: c.image || `/images/cities/${c.slug}.jpg`,
          venueCount: countsByCity[String(c._id)] ?? 0,
          isPopular: Boolean(c.isPopular),
        }))
        .sort((a: any, b: any) => {
          if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
          return b.venueCount - a.venueCount;
        })
        .slice(0, 6),
      blogPosts: (blogPostsRaw || []).map((b: any) => ({
        id: String(b._id),
        title: b.title,
        slug: b.slug,
        excerpt: b.excerpt,
        image: b.image,
        category: b.category,
        author: b.author,
        readTime: b.readTime,
        createdAt: b.createdAt ? new Date(b.createdAt).toISOString() : new Date().toISOString(),
      })),
    };
  },
  ["venuza-home-v1"],
  { revalidate: 60, tags: ["home", "venues", "cities", "categories", "blog"] }
);

export async function getCachedHomeData() {
  try {
    return await _cachedHomeData();
  } catch (err) {
    console.warn("getCachedHomeData fallback:", err);
    return { categories: [], popularVenues: [], cities: [], blogPosts: [] };
  }
}

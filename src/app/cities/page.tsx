import { Metadata } from "next";
import { connectMongo } from "@/lib/mongodb";
import { City } from "@/models";
import Link from "next/link";
import Image from "next/image";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Cities | Venuza",
  description: "Browse event venues across top cities in India.",
};

export default async function CitiesPage() {
  let cities: any[] = [];
  try {
    await connectMongo();
    const rawCities = await City.find().sort({ venueCount: -1 }).lean();
    cities = rawCities.map((city: any) => ({
      ...city,
      id: String(city._id),
    }));
  } catch (err) {
    console.warn("CitiesPage fetch fallback:", err);
  }

  return (
    <div className="bg-gray-50 min-h-screen py-16">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">Discover Venues by City</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Find the perfect venue in your city or destination.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {cities.map((city) => (
            <Link key={city.id} href={`/venues?city=${city.slug}`} className="group block text-center">
              <div className="relative aspect-square rounded-full overflow-hidden mb-4 border-4 border-white ring-1 ring-gray-200/70 group-hover:ring-brand-300 shadow-soft bg-gray-100 mx-auto w-full max-w-[210px] transition-all duration-300">
                <Image 
                  src={city.image || `/images/cities/${city.slug}.jpg`}
                  alt={city.name}
                  fill
                  sizes="(max-width: 768px) 45vw, 210px"
                  quality={90}
                  className="object-cover object-center group-hover:scale-110 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/15 group-hover:bg-black/0 transition-colors duration-300"></div>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-lg group-hover:text-brand-500 transition-colors">{city.name}</h3>
                <p className="text-sm text-gray-500">{city.venueCount} Venues</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

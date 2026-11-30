import { Metadata } from "next";
import { connectMongo } from "@/lib/mongodb";
import { Venue, EventCategory, City } from "@/models";
import EnquiryForm from "@/components/enquiry/EnquiryForm";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Send Enquiry | Celibrate",
  description: "Send your event details and let us find the perfect venue.",
};

export default async function EnquiryPage(props: { searchParams: Promise<{ venueId?: string, package?: string }> }) {
  const searchParams = await props.searchParams;
  const initialVenueId = searchParams.venueId;
  const selectedPackage = searchParams.package;

  await connectMongo();

  // Fetch data for dropdowns
  const [venuesRaw, eventCategoriesRaw, cities] = await Promise.all([
    Venue.find().sort({ name: 1 }).lean(),
    EventCategory.find().sort({ name: 1 }).lean(),
    City.find().lean(),
  ]);

  const cityMap = Object.fromEntries(cities.map((c: any) => [String(c._id), c.name]));

  const venues = venuesRaw.map((v: any) => ({
    id: String(v._id),
    name: v.name,
    type: v.venueType || v.type,
    city: { name: v.cityName || cityMap[v.cityId] || v.cityId },
  }));

  const eventCategories = eventCategoriesRaw.map((cat: any) => ({
    id: String(cat._id),
    name: cat.name,
  }));

  return (
    <div className="bg-gray-50 min-h-screen py-12 md:py-20">
      <div className="container mx-auto px-4 max-w-3xl">
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Plan Your Event</h1>
          <p className="text-gray-600 text-lg">
            Send us your event requirements and our dedicated event coordinator will contact you to discuss availability and packages.
          </p>
        </div>

        <EnquiryForm 
          venues={venues} 
          eventCategories={eventCategories} 
          initialVenueId={initialVenueId} 
          selectedPackage={selectedPackage}
        />
      </div>
    </div>
  );
}

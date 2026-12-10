"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  MapPin,
  Users,
  IndianRupee,
  Star,
  Sparkles,
  ImageIcon,
  ShieldCheck,
  ExternalLink,
  Car,
  BedDouble,
  Lock,
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";

interface VenueImage {
  id: string;
  url: string;
  caption?: string;
  category?: string;
  isPrimary?: boolean;
}

interface OwnerListedVenue {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
  address?: string;
  city?: { id: string; name: string };
  area?: { id: string; name: string } | null;
  capacity?: number;
  indoorCap?: number;
  outdoorCap?: number;
  startingPrice?: number;
  parkingCap?: number;
  roomCount?: number;
  description?: string;
  coverImage?: string;
  isVerified?: boolean;
  amenities?: Array<{ id?: string; name: string } | string>;
  images?: VenueImage[];
}

export default function OwnerVenuePage() {
  const [venues, setVenues] = useState<OwnerListedVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewImage, setPreviewImage] = useState<{ url: string; caption?: string; venueName: string } | null>(null);

  useEffect(() => {
    const fetchListedVenues = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/owner/venue");
        const json = await res.json();
        if (json.success && json.data) {
          setVenues(Array.isArray(json.data.venues) ? json.data.venues : []);
        }
      } catch (err) {
        console.error("Failed to load listed venues:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchListedVenues();
  }, []);

  const renderStatusBadge = (status: string) => {
    if (status === "APPROVED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Approved & Live
        </span>
      );
    }
    if (status === "PENDING") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3.5 h-3.5" />
          Pending Review
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
        <AlertCircle className="w-3.5 h-3.5" />
        {status || "Listed"}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-xs text-gray-400">
        <Building2 className="w-8 h-8 mx-auto text-gray-300 animate-pulse mb-2" />
        Loading your listed venues...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Venue Profile & Photo Management
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            View your listed venues, capacities, amenities, and photo gallery.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            Read-Only View
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-50 text-brand-700 text-xs font-bold border border-brand-100">
            <Building2 className="w-3.5 h-3.5" />
            {venues.length} {venues.length === 1 ? "Listed Venue" : "Listed Venues"}
          </span>
        </div>
      </div>

      {/* Admin Managed Info Notice */}
      <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs text-blue-800">
        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
        <span>
          Venue details and gallery photos are managed by Venuza Admin. Contact your administrator if you need to update or remove any listing information.
        </span>
      </div>

      {/* Empty State */}
      {venues.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-gray-200 p-12 text-center max-w-lg mx-auto shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-brand-50 text-brand-500 flex items-center justify-center mx-auto mb-4 border border-brand-100">
            <Building2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-1">No Listed Venues Yet</h2>
          <p className="text-xs text-gray-500 leading-relaxed">
            No venues are currently linked to your owner account. Once an administrator lists and assigns your venue, it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {venues.map((v, idx) => {
            const coverPhoto =
              v.images?.find((img) => img.isPrimary)?.url ||
              v.images?.[0]?.url ||
              v.coverImage;
            const amenityNames = (v.amenities || [])
              .map((a) => (typeof a === "string" ? a : a.name))
              .filter(Boolean);

            return (
              <div
                key={v.id}
                className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden"
              >
                {/* Venue Summary Banner */}
                <div className="p-6 sm:p-8 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/80 to-white">
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-2xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {coverPhoto ? (
                        <img
                          src={coverPhoto}
                          alt={v.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Building2 className="w-7 h-7 text-gray-300" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-gray-400">#{idx + 1}</span>
                        <h2 className="text-lg sm:text-xl font-black text-gray-900">{v.name}</h2>
                        <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {v.type}
                        </span>
                        {renderStatusBadge(v.status)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-brand-500" />
                          {v.address}
                          {v.city?.name ? `, ${v.city.name}` : ""}
                        </span>
                      </div>
                    </div>
                  </div>

                  {v.status === "APPROVED" && v.slug && (
                    <Link
                      href={`/venues/${v.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-colors shrink-0 self-start md:self-center"
                    >
                      <span>View Live Listing</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>

                {/* Venue Specs & Details (Read-Only) */}
                <div className="p-6 sm:p-8 space-y-6 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                      <span className="text-[11px] text-gray-500 flex items-center gap-1 mb-1">
                        <IndianRupee className="w-3.5 h-3.5 text-brand-500" />
                        Starting Rent
                      </span>
                      <span className="text-sm font-black text-gray-900">
                        ₹{Number(v.startingPrice || 0).toLocaleString("en-IN")}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                      <span className="text-[11px] text-gray-500 flex items-center gap-1 mb-1">
                        <Users className="w-3.5 h-3.5 text-brand-500" />
                        Max Guest Capacity
                      </span>
                      <span className="text-sm font-black text-gray-900">
                        {v.capacity || 0} Guests
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                      <span className="text-[11px] text-gray-500 flex items-center gap-1 mb-1">
                        <Car className="w-3.5 h-3.5 text-brand-500" />
                        Parking Capacity
                      </span>
                      <span className="text-sm font-black text-gray-900">
                        {v.parkingCap ?? 0} Vehicles
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                      <span className="text-[11px] text-gray-500 flex items-center gap-1 mb-1">
                        <BedDouble className="w-3.5 h-3.5 text-brand-500" />
                        AC / Guest Rooms
                      </span>
                      <span className="text-sm font-black text-gray-900">
                        {v.roomCount ?? 0} Rooms
                      </span>
                    </div>
                  </div>

                  {v.description && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                        Venue Description
                      </h3>
                      <p className="text-gray-700 leading-relaxed bg-gray-50/70 p-4 rounded-2xl border border-gray-100">
                        {v.description}
                      </p>
                    </div>
                  )}

                  {amenityNames.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Amenities & Features ({amenityNames.length})</span>
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {amenityNames.map((amenity) => (
                          <span
                            key={amenity}
                            className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-100 font-semibold text-xs"
                          >
                            {amenity}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Read-Only Photo Gallery */}
                  <div className="pt-4 border-t border-gray-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-brand-500" />
                        <span>Listed Venue Photos ({v.images?.length || 0})</span>
                      </h3>
                    </div>

                    {v.images && v.images.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                        {v.images.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              setPreviewImage({
                                url: img.url,
                                caption: img.caption,
                                venueName: v.name,
                              })
                            }
                            className={`text-left rounded-2xl border overflow-hidden bg-white shadow-2xs group transition-all ${
                              img.isPrimary
                                ? "border-brand-500 ring-2 ring-brand-500/20"
                                : "border-gray-200 hover:border-gray-300"
                            }`}
                          >
                            <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
                              <img
                                src={img.url}
                                alt={img.caption || v.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              {img.isPrimary && (
                                <div className="absolute top-2 left-2 bg-brand-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-sm">
                                  <Star className="w-3 h-3 fill-white" />
                                  Cover Photo
                                </div>
                              )}
                            </div>

                            {(img.category || img.caption) && (
                              <div className="p-2.5 bg-white border-t border-gray-100 flex items-center justify-between gap-2">
                                {img.category && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 shrink-0">
                                    {img.category}
                                  </span>
                                )}
                                <span className="text-[11px] text-gray-500 truncate">
                                  {img.caption || ""}
                                </span>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-xs text-gray-500">
                        No photos listed for this venue yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Read-Only Lightbox Image Preview */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
              <div>
                <h3 className="text-sm font-bold text-gray-900">{previewImage.venueName}</h3>
                {previewImage.caption && (
                  <p className="text-xs text-gray-500">{previewImage.caption}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={previewImage.url}
                alt={previewImage.caption || previewImage.venueName}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

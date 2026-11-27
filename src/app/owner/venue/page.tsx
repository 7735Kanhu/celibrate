"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  Building2,
  Save,
  CheckCircle,
  MapPin,
  Users,
  IndianRupee,
  Layers,
  Plus,
  X,
  Star,
  Trash2,
  Sparkles,
  ChevronDown,
  UploadCloud,
  ImageIcon,
} from "lucide-react";
import MultiImageUpload, { VenueImageItem } from "@/components/ui/MultiImageUpload";

export default function OwnerVenuePage() {
  const [venue, setVenue] = useState<any>(null);
  const [venues, setVenues] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [selectedVenueId, setSelectedVenueId] = useState<string>("");

  // Additional images to append to current venue
  const [additionalImages, setAdditionalImages] = useState<VenueImageItem[]>([]);
  const [appendingPhotos, setAppendingPhotos] = useState(false);

  // Add New Venue Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newVenueImages, setNewVenueImages] = useState<VenueImageItem[]>([]);
  const [newVenue, setNewVenue] = useState({
    name: "",
    type: "Kalyan Mandap",
    cityId: "",
    address: "",
    capacity: 400,
    startingPrice: 80000,
    parkingCap: 30,
    roomCount: 4,
    description: "",
  });

  useEffect(() => {
    fetchVenueData();
  }, []);

  const fetchVenueData = async (targetVenueId?: string) => {
    try {
      setLoading(true);
      const url = targetVenueId ? `/api/owner/venue?venueId=${targetVenueId}` : "/api/owner/venue";
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && json.data) {
        setVenue(json.data.venue);
        setVenues(json.data.venues || []);
        setCities(json.data.cities || []);
        if (json.data.venue) {
          setSelectedVenueId(json.data.venue.id);
        }
        if (!newVenue.cityId && json.data.cities?.length > 0) {
          setNewVenue((prev) => ({ ...prev, cityId: json.data.cities[0].id }));
        }
      }
    } catch (err) {
      console.error("Failed to load venue:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectVenue = (venueId: string) => {
    setSelectedVenueId(venueId);
    setAdditionalImages([]);
    fetchVenueData(venueId);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venue) return;

    try {
      const res = await fetch("/api/owner/venue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueId: venue.id,
          name: venue.name,
          type: venue.type,
          description: venue.description,
          address: venue.address,
          capacity: venue.capacity,
          startingPrice: venue.startingPrice,
          parkingCap: venue.parkingCap,
          roomCount: venue.roomCount,
        }),
      });

      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
        fetchVenueData(venue.id);
      } else {
        alert("Failed to update venue details");
      }
    } catch {
      alert("Error updating venue details");
    }
  };

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      const res = await fetch("/api/owner/venue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newVenue,
          images: newVenueImages,
        }),
      });

      const json = await res.json();
      if (json.success && json.data?.venue) {
        setShowAddModal(false);
        setNewVenueImages([]);
        setNewVenue({
          name: "",
          type: "Kalyan Mandap",
          cityId: cities[0]?.id || "",
          address: "",
          capacity: 400,
          startingPrice: 80000,
          parkingCap: 30,
          roomCount: 4,
          description: "",
        });
        // Switch to newly created venue
        fetchVenueData(json.data.venue.id);
      } else {
        alert(json.error?.message || "Failed to create venue");
      }
    } catch {
      alert("Error creating venue");
    } finally {
      setCreating(false);
    }
  };

  const handleAppendPhotos = async () => {
    if (!venue || additionalImages.length === 0) return;

    try {
      setAppendingPhotos(true);
      const res = await fetch("/api/owner/venue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueId: venue.id,
          imagesToAdd: additionalImages,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setAdditionalImages([]);
        fetchVenueData(venue.id);
      } else {
        alert(json.error?.message || "Failed to add photos");
      }
    } catch {
      alert("Error adding photos");
    } finally {
      setAppendingPhotos(false);
    }
  };

  const handleSetPrimaryPhoto = async (imageId: string) => {
    if (!venue) return;
    try {
      const res = await fetch("/api/owner/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: imageId,
          venueId: venue.id,
          setPrimary: true,
        }),
      });
      if (res.ok) {
        fetchVenueData(venue.id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePhoto = async (imageId: string) => {
    if (!confirm("Delete this photo from your venue profile?")) return;
    try {
      const res = await fetch(`/api/owner/gallery?id=${imageId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchVenueData(venue?.id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading && !venue) {
    return (
      <div className="p-16 text-center text-xs text-gray-400">
        <Building2 className="w-8 h-8 mx-auto text-gray-300 animate-pulse mb-2" />
        Loading venue details & Cloudinary gallery...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Header & Venue Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Venue Profile & Photo Management
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Manage your venue details, guest capacities, and Cloudinary image gallery.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Venue Switcher if owner has multiple venues */}
          {venues.length > 1 && (
            <div className="relative">
              <select
                value={selectedVenueId}
                onChange={(e) => handleSelectVenue(e.target.value)}
                className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-200 rounded-xl py-2 px-3 pr-8 focus:outline-none focus:border-brand-500 appearance-none cursor-pointer"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-2.5 pointer-events-none" />
            </div>
          )}

          {/* Add New Venue Button */}
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Venue</span>
          </button>
        </div>
      </div>

      {/* Empty State if owner has no venue yet */}
      {!venue ? (
        <div className="bg-white rounded-3xl border border-dashed border-gray-200 p-12 text-center max-w-lg mx-auto shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-brand-50 text-brand-500 flex items-center justify-center mx-auto mb-4 border border-brand-100">
            <Building2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-1">No Venues Found</h2>
          <p className="text-xs text-gray-500 mb-6 leading-relaxed">
            You don't have an active venue linked to your owner account yet. Add your first venue along with high-quality Cloudinary photos to start receiving booking enquiries!
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Your First Venue</span>
          </button>
        </div>
      ) : (
        <>
          {/* Active Venue Details Form */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-card p-6 sm:p-8">
            {saved && (
              <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Venue details updated successfully!</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-6 text-xs">
              {/* Section 1: Basic Info */}
              <div>
                <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-2 mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-brand-500" />
                  <span>Basic Venue Details</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Venue Name *</label>
                    <input
                      type="text"
                      required
                      value={venue.name}
                      onChange={(e) => setVenue({ ...venue, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-bold text-gray-900"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Venue Type *</label>
                    <select
                      value={venue.type}
                      onChange={(e) => setVenue({ ...venue, type: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white font-medium text-xs focus:outline-none focus:border-brand-500"
                    >
                      <option value="Kalyan Mandap">Kalyan Mandap</option>
                      <option value="Banquet Hall">Banquet Hall</option>
                      <option value="Hotel">Hotel</option>
                      <option value="Resort">Resort</option>
                      <option value="Lawn">Lawn</option>
                      <option value="Convention Centre">Convention Centre</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-gray-700 mb-1">Description *</label>
                    <textarea
                      rows={4}
                      required
                      value={venue.description}
                      onChange={(e) => setVenue({ ...venue, description: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 leading-relaxed"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Capacity & Pricing */}
              <div>
                <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-2 mb-4 flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-brand-500" />
                  <span>Capacities & Base Rental Pricing</span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Max Guests</label>
                    <input
                      type="number"
                      value={venue.capacity}
                      onChange={(e) => setVenue({ ...venue, capacity: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Starting Price (₹)</label>
                    <input
                      type="number"
                      value={venue.startingPrice}
                      onChange={(e) => setVenue({ ...venue, startingPrice: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Parking Slots</label>
                    <input
                      type="number"
                      value={venue.parkingCap || 0}
                      onChange={(e) => setVenue({ ...venue, parkingCap: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">AC Rooms Count</label>
                    <input
                      type="number"
                      value={venue.roomCount || 0}
                      onChange={(e) => setVenue({ ...venue, roomCount: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Physical Address */}
              <div>
                <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-2 mb-4 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-brand-500" />
                  <span>Location & Address</span>
                </h2>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Full Physical Address</label>
                  <input
                    type="text"
                    required
                    value={venue.address}
                    onChange={(e) => setVenue({ ...venue, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-100">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Venue Profile</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 4: Dynamic Cloudinary Photo Gallery */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-brand-500" />
                  <span>Venue Photo Gallery ({venue.images?.length || 0} photos)</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Photos are hosted and delivered via Cloudinary CDN for optimal loading speed.
                </p>
              </div>
            </div>

            {/* Current Photos Grid */}
            {venue.images && venue.images.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {venue.images.map((img: any) => (
                  <div
                    key={img.id}
                    className={`relative rounded-2xl border overflow-hidden bg-white shadow-2xs group transition-all ${
                      img.isPrimary ? "border-brand-500 ring-2 ring-brand-500/20" : "border-gray-200"
                    }`}
                  >
                    <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
                      <img
                        src={img.url}
                        alt={img.caption || venue.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {/* Primary Cover Badge */}
                      {img.isPrimary && (
                        <div className="absolute top-2 left-2 bg-brand-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-sm">
                          <Star className="w-3 h-3 fill-white" />
                          Cover Photo
                        </div>
                      )}

                      {/* Action buttons */}
                      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!img.isPrimary && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryPhoto(img.id)}
                            title="Set as Cover Photo"
                            className="p-1.5 bg-black/60 hover:bg-brand-500 text-white rounded-lg transition-colors shadow-sm"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(img.id)}
                          title="Delete Photo"
                          className="p-1.5 bg-black/60 hover:bg-rose-600 text-white rounded-lg transition-colors shadow-sm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 bg-white border-t border-gray-100 flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                        {img.category}
                      </span>
                      <span className="text-[11px] text-gray-500 truncate max-w-[120px]">
                        {img.caption}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-xs text-gray-500">
                No photos uploaded yet. Upload high-resolution photos below to attract event planners!
              </div>
            )}

            {/* Upload Additional Photos Section */}
            <div className="pt-4 border-t border-gray-100 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                Upload Additional Photos to Cloudinary
              </h3>

              <MultiImageUpload
                value={additionalImages}
                onChange={setAdditionalImages}
                maxFiles={10}
                label="Select Additional Photos"
                description="Upload hall, lawn, stage, and dining images to expand your venue profile."
              />

              {additionalImages.length > 0 && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={appendingPhotos}
                    onClick={handleAppendPhotos}
                    className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 transition-all"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{appendingPhotos ? "Saving Photos..." : `Save ${additionalImages.length} Photo(s) to Gallery`}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Add New Venue Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Add New Venue</h2>
                <p className="text-xs text-gray-500">
                  Register another venue under your owner account with Cloudinary photos.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewVenueImages([]);
                }}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVenue} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Venue Name *</label>
                <input
                  type="text"
                  required
                  value={newVenue.name}
                  onChange={(e) => setNewVenue({ ...newVenue, name: e.target.value })}
                  placeholder="e.g. Royal Palace Banquet & Lawns"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-bold text-gray-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Venue Type *</label>
                  <select
                    value={newVenue.type}
                    onChange={(e) => setNewVenue({ ...newVenue, type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 bg-white"
                  >
                    <option value="Kalyan Mandap">Kalyan Mandap</option>
                    <option value="Banquet Hall">Banquet Hall</option>
                    <option value="Hotel">Hotel</option>
                    <option value="Resort">Resort</option>
                    <option value="Lawn">Lawn</option>
                    <option value="Convention Centre">Convention Centre</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">City *</label>
                  <select
                    value={newVenue.cityId}
                    onChange={(e) => setNewVenue({ ...newVenue, cityId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 bg-white"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Physical Address *</label>
                <input
                  type="text"
                  required
                  value={newVenue.address}
                  onChange={(e) => setNewVenue({ ...newVenue, address: e.target.value })}
                  placeholder="e.g. Near Info City, Patia, Bhubaneswar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Max Guests</label>
                  <input
                    type="number"
                    value={newVenue.capacity}
                    onChange={(e) => setNewVenue({ ...newVenue, capacity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Starting Price (₹)</label>
                  <input
                    type="number"
                    value={newVenue.startingPrice}
                    onChange={(e) => setNewVenue({ ...newVenue, startingPrice: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Parking Slots</label>
                  <input
                    type="number"
                    value={newVenue.parkingCap}
                    onChange={(e) => setNewVenue({ ...newVenue, parkingCap: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">AC Rooms</label>
                  <input
                    type="number"
                    value={newVenue.roomCount}
                    onChange={(e) => setNewVenue({ ...newVenue, roomCount: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newVenue.description}
                  onChange={(e) => setNewVenue({ ...newVenue, description: e.target.value })}
                  placeholder="Highlights, bridal room availability, catering policies..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:border-brand-500 leading-relaxed"
                />
              </div>

              {/* Cloudinary Multiple Image Upload */}
              <div className="pt-2 border-t border-gray-100">
                <MultiImageUpload
                  value={newVenueImages}
                  onChange={setNewVenueImages}
                  maxFiles={12}
                  label="Venue Photos (Cloudinary)"
                  description="Upload multiple venue photos. Choose one as Cover photo to showcase in search results."
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 sticky bottom-0 bg-white py-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewVenueImages([]);
                  }}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold shadow-sm disabled:opacity-50"
                >
                  {creating ? "Creating Venue..." : "Create Venue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

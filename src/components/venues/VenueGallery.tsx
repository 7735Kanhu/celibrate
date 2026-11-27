"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Camera,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Sparkles,
} from "lucide-react";

interface VenueGalleryProps {
  venueName: string;
  images: Array<{
    id: string;
    url: string;
    caption?: string | null;
    category: string;
    isPrimary: boolean;
  }>;
}

export default function VenueGallery({ venueName, images = [] }: VenueGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [filterCategory, setFilterCategory] = useState<string>("ALL");

  const defaultPlaceholder =
    "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200";

  const allImages =
    images.length > 0
      ? images
      : [
          {
            id: "default-1",
            url: defaultPlaceholder,
            caption: venueName,
            category: "Main Hall",
            isPrimary: true,
          },
        ];

  const primaryImage =
    allImages.find((img) => img.isPrimary)?.url || allImages[0]?.url || defaultPlaceholder;

  const otherImages = allImages.filter((img) => img.url !== primaryImage).slice(0, 4);

  const categories = ["ALL", ...Array.from(new Set(allImages.map((img) => img.category)))];

  const filteredImages =
    filterCategory === "ALL"
      ? allImages
      : allImages.filter((img) => img.category === filterCategory);

  const openLightbox = (index: number) => {
    setCurrentIndex(index);
    setLightboxOpen(true);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : filteredImages.length - 1));
  };

  const handleNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev < filteredImages.length - 1 ? prev + 1 : 0));
  };

  return (
    <div className="relative">
      {/* Main Grid View */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 rounded-2xl md:rounded-3xl overflow-hidden aspect-[4/3] md:aspect-[21/9] bg-gray-100 shadow-sm">
        {/* Main large image */}
        <div
          onClick={() => openLightbox(0)}
          className={`relative cursor-pointer overflow-hidden group ${
            otherImages.length > 0 ? "md:col-span-2 md:row-span-2" : "md:col-span-4 md:row-span-2"
          }`}
        >
          <img
            src={primaryImage}
            alt={venueName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors" />
        </div>

        {/* 4 surrounding images on desktop */}
        {otherImages.map((img, idx) => {
          const originalIdx = allImages.findIndex((i) => i.id === img.id);
          const isLastSlot = idx === 3;
          const remainingCount = allImages.length - 5;

          return (
            <div
              key={img.id || idx}
              onClick={() => openLightbox(originalIdx >= 0 ? originalIdx : idx + 1)}
              className="hidden md:block relative cursor-pointer overflow-hidden group bg-gray-200 aspect-[4/3]"
            >
              <img
                src={img.url}
                alt={img.caption || `${venueName} photo ${idx + 1}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />

              {/* +X More Photos Overlay on the 4th thumbnail if there are more */}
              {isLastSlot && remainingCount > 0 ? (
                <div className="absolute inset-0 bg-black/60 hover:bg-black/70 flex flex-col items-center justify-center text-white backdrop-blur-xs transition-colors">
                  <Camera className="w-6 h-6 mb-1 text-white" />
                  <span className="text-base font-bold">+{remainingCount} Photos</span>
                  <span className="text-[11px] text-gray-300">View All Gallery</span>
                </div>
              ) : (
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
              )}
            </div>
          );
        })}
      </div>

      {/* Floating "View All Photos" Button */}
      {allImages.length > 1 && (
        <button
          onClick={() => openLightbox(0)}
          className="absolute bottom-4 right-4 bg-white/95 hover:bg-white text-gray-900 px-4 py-2 rounded-xl text-xs font-bold shadow-card hover:shadow-card-hover flex items-center gap-2 backdrop-blur-md transition-all border border-gray-100"
        >
          <Camera className="w-4 h-4 text-brand-600" />
          <span>View All {allImages.length} Photos</span>
        </button>
      )}

      {/* Interactive Lightbox / Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setLightboxOpen(false)}
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between text-white border-b border-white/10 pb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-bold text-sm sm:text-base">{venueName} Gallery</h3>
              <p className="text-xs text-gray-400">
                Photo {currentIndex + 1} of {filteredImages.length}
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto max-w-md py-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setFilterCategory(cat);
                    setCurrentIndex(0);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                    filterCategory === cat
                      ? "bg-brand-500 text-white"
                      : "bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              onClick={() => setLightboxOpen(false)}
              className="p-2 text-gray-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Center Image with Navigation Arrows */}
          <div
            className="relative flex-1 flex items-center justify-center my-4 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {filteredImages.length > 1 && (
              <button
                onClick={handlePrev}
                className="absolute left-2 sm:left-6 z-10 p-3 bg-black/50 hover:bg-black/80 text-white rounded-full transition-all border border-white/10"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {filteredImages[currentIndex] && (
              <div className="relative max-w-5xl max-h-[75vh] w-full h-full flex flex-col items-center justify-center">
                <img
                  src={filteredImages[currentIndex].url}
                  alt={filteredImages[currentIndex].caption || venueName}
                  className="max-w-full max-h-[70vh] object-contain rounded-2xl shadow-2xl"
                />
                <div className="mt-3 text-center">
                  <span className="text-xs font-semibold text-white/90">
                    {filteredImages[currentIndex].caption || `${filteredImages[currentIndex].category} view`}
                  </span>
                  <span className="ml-2 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-white/20 text-gray-300">
                    {filteredImages[currentIndex].category}
                  </span>
                </div>
              </div>
            )}

            {filteredImages.length > 1 && (
              <button
                onClick={handleNext}
                className="absolute right-2 sm:right-6 z-10 p-3 bg-black/50 hover:bg-black/80 text-white rounded-full transition-all border border-white/10"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnail Strip */}
          <div
            className="flex items-center justify-center gap-2 overflow-x-auto py-2 border-t border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {filteredImages.map((img, idx) => (
              <button
                key={img.id || idx}
                onClick={() => setCurrentIndex(idx)}
                className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${
                  currentIndex === idx
                    ? "border-brand-500 scale-105 ring-2 ring-brand-500/50"
                    : "border-transparent opacity-60 hover:opacity-100"
                }`}
              >
                <img
                  src={img.url}
                  alt={img.caption || "Thumbnail"}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


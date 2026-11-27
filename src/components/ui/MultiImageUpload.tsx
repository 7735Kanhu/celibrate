"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import {
  UploadCloud,
  X,
  Star,
  CheckCircle,
  Loader2,
  Image as ImageIcon,
  AlertCircle,
  Sparkles,
} from "lucide-react";

export interface VenueImageItem {
  id?: string;
  url: string;
  category: string;
  caption?: string;
  isPrimary: boolean;
  public_id?: string;
}

interface MultiImageUploadProps {
  value: VenueImageItem[];
  onChange: (images: VenueImageItem[]) => void;
  maxFiles?: number;
  label?: string;
  description?: string;
}

const CATEGORIES = [
  "Main Hall",
  "Exterior",
  "Stage",
  "Dining",
  "Rooms",
  "Parking",
  "Garden",
  "Decoration",
];

export default function MultiImageUpload({
  value = [],
  onChange,
  maxFiles = 10,
  label = "Venue Photos (Cloudinary)",
  description = "Upload multiple high-resolution photos of your venue. The cover photo will appear on search listings.",
}: MultiImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCloudinaryConfigured, setIsCloudinaryConfigured] = useState<boolean | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check Cloudinary connection status
  useEffect(() => {
    fetch("/api/upload/cloudinary")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setIsCloudinaryConfigured(data.data.isCloudinaryConfigured);
        }
      })
      .catch(() => {});
  }, []);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setErrorMessage(null);
    setUploading(true);

    try {
      const formData = new FormData();
      const filesArray = Array.from(files);

      // Validate total files count
      if (value.length + filesArray.length > maxFiles) {
        setErrorMessage(`You can upload a maximum of ${maxFiles} images.`);
        setUploading(false);
        return;
      }

      filesArray.forEach((file) => {
        formData.append("files", file);
      });

      const res = await fetch("/api/upload/cloudinary", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to upload images to Cloudinary");
      }

      const uploadedImages: VenueImageItem[] = json.data.images.map(
        (img: any, idx: number) => ({
          url: img.url,
          category: img.category || "Main Hall",
          caption: img.caption || `${img.category || "Main Hall"} view`,
          isPrimary: value.length === 0 && idx === 0,
          public_id: img.public_id,
        })
      );

      const updated = [...value, ...uploadedImages];
      // Ensure at least one image is primary
      if (!updated.some((img) => img.isPrimary) && updated.length > 0) {
        updated[0].isPrimary = true;
      }

      onChange(updated);
    } catch (err: any) {
      console.error("Upload error:", err);
      setErrorMessage(err.message || "Failed to upload images");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSetPrimary = (index: number) => {
    const updated = value.map((img, i) => ({
      ...img,
      isPrimary: i === index,
    }));
    onChange(updated);
  };

  const handleCategoryChange = (index: number, newCategory: string) => {
    const updated = [...value];
    updated[index] = { ...updated[index], category: newCategory };
    onChange(updated);
  };

  const handleCaptionChange = (index: number, newCaption: string) => {
    const updated = [...value];
    updated[index] = { ...updated[index], caption: newCaption };
    onChange(updated);
  };

  const handleRemove = (index: number) => {
    const updated = value.filter((_, i) => i !== index);
    if (updated.length > 0 && !updated.some((img) => img.isPrimary)) {
      updated[0].isPrimary = true;
    }
    onChange(updated);
  };

  return (
    <div className="space-y-4">
      {/* Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-bold text-gray-900 tracking-tight">
            {label}
          </label>
          <p className="text-[11px] text-gray-500 mt-0.5">{description}</p>
        </div>

        {/* Cloudinary connection badge */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {isCloudinaryConfigured ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Sparkles className="w-3 h-3 text-emerald-600" />
              Cloudinary Active
            </span>
          ) : isCloudinaryConfigured === false ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <AlertCircle className="w-3 h-3" />
              Local Storage Fallback
            </span>
          ) : null}
          <span className="text-[11px] font-medium text-gray-400">
            ({value.length}/{maxFiles} photos)
          </span>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onClick={() => !uploading && fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!uploading && e.dataTransfer.files) {
            handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
          uploading
            ? "bg-gray-50 border-gray-300 pointer-events-none opacity-80"
            : "border-brand-200 bg-brand-50/30 hover:bg-brand-50/70 hover:border-brand-400"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
            <p className="text-xs font-bold text-gray-700">Uploading to Cloudinary...</p>
            <p className="text-[11px] text-gray-400">Optimizing resolution and generating dynamic URLs</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5 py-1">
            <div className="p-3 bg-white rounded-2xl shadow-sm text-brand-600 border border-brand-100">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="mt-1">
              <span className="text-xs font-bold text-brand-600 hover:text-brand-700">
                Click to select multiple photos
              </span>
              <span className="text-xs text-gray-500"> or drag and drop</span>
            </div>
            <p className="text-[11px] text-gray-400">
              Supports PNG, JPG, WEBP (up to 10MB each)
            </p>
          </div>
        )}
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Uploaded Images Grid */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
          {value.map((img, idx) => (
            <div
              key={img.id || img.url || idx}
              className={`relative rounded-2xl border overflow-hidden bg-white shadow-2xs group transition-all ${
                img.isPrimary
                  ? "border-brand-500 ring-2 ring-brand-500/20"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              {/* Image Preview */}
              <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
                <img
                  src={img.url}
                  alt={img.caption || `Photo ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Primary Cover Badge */}
                {img.isPrimary && (
                  <div className="absolute top-2 left-2 bg-brand-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-sm">
                    <Star className="w-3 h-3 fill-white" />
                    Cover Photo
                  </div>
                )}

                {/* Top Action Overlay */}
                <div className="absolute top-2 right-2 flex items-center gap-1">
                  {!img.isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(idx)}
                      title="Set as Cover Photo"
                      className="p-1.5 bg-black/60 hover:bg-brand-500 text-white rounded-lg transition-colors shadow-sm"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="Remove Photo"
                    className="p-1.5 bg-black/60 hover:bg-rose-600 text-white rounded-lg transition-colors shadow-sm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Photo Details / Metadata */}
              <div className="p-2.5 space-y-1.5 bg-white border-t border-gray-100">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-0.5">
                    Category
                  </label>
                  <select
                    value={img.category}
                    onChange={(e) => handleCategoryChange(idx, e.target.value)}
                    className="w-full text-[11px] font-semibold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:border-brand-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <input
                    type="text"
                    value={img.caption || ""}
                    placeholder="Caption (e.g. Grand Entrance)"
                    onChange={(e) => handleCaptionChange(idx, e.target.value)}
                    className="w-full text-[11px] text-gray-700 bg-white border border-gray-200 rounded-lg px-2 py-1 placeholder:text-gray-400 focus:outline-none focus:border-brand-500 truncate"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


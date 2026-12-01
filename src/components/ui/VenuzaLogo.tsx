import React from "react";
import { cn } from "@/lib/utils";

interface VenuzaLogoProps {
  variant?: "default" | "compact" | "dark" | "auth";
  showTagline?: boolean;
  className?: string;
}

export default function VenuzaLogo({
  variant = "default",
  showTagline = false,
  className,
}: VenuzaLogoProps) {
  const isCompact = variant === "compact";
  const isDark = variant === "dark";
  const isAuth = variant === "auth";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <img
        src="/images/venuza-icon.png"
        alt="Venuza Logo"
        className={cn(
          "object-contain shrink-0",
          isCompact ? "w-8 h-8" : isAuth ? "w-11 h-11" : "w-9 h-9 md:w-10 md:h-10"
        )}
      />
      <span className="flex flex-col leading-none text-left">
        <span
          className={cn(
            "font-black tracking-tight",
            isCompact ? "text-xl" : isAuth ? "text-3xl" : "text-2xl",
            isDark
              ? "text-white"
              : "bg-gradient-to-r from-[#58123F] via-[#8E1B54] to-[#C68E28] bg-clip-text text-transparent"
          )}
        >
          VENUZA
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[10px] font-semibold tracking-wider uppercase mt-0.5",
              isDark ? "text-amber-200/80" : "text-gray-500"
            )}
          >
            Discover. Celebrate. Cherish.
          </span>
        )}
      </span>
    </span>
  );
}

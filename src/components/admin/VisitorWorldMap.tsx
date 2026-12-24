"use client";

import { useState, useMemo } from "react";
import {
  Globe,
  Monitor,
  Smartphone,
  Tablet,
  Cpu,
  MapPin,
  Users,
} from "lucide-react";

export interface DeviceBreakdownRow {
  deviceType: "PC" | "Mobile" | "Tablet" | "Other";
  count: number;
  percentage: number;
}

export interface CityBreakdownRow {
  city: string;
  country: string;
  countryCode?: string;
  latitude: number | null;
  longitude: number | null;
  count: number;
  pcCount: number;
  mobileCount: number;
  tabletCount: number;
  otherCount: number;
  lastVisit: string | null;
}

export interface VisitorAnalyticsData {
  totalVisits: number;
  uniqueCitiesCount: number;
  deviceBreakdown: DeviceBreakdownRow[];
  cityBreakdown: CityBreakdownRow[];
}

// Fallback coordinates [longitude, latitude] for common cities if edge geo lacked lat/lng
const CITY_COORDS_FALLBACK: Record<string, [number, number]> = {
  bhubaneswar: [85.8245, 20.2961],
  cuttack: [85.883, 20.4625],
  puri: [85.8312, 19.8135],
  rourkela: [84.8536, 22.2604],
  berhampur: [84.7941, 19.315],
  kolkata: [88.3639, 22.5726],
  delhi: [77.209, 28.6139],
  "new delhi": [77.209, 28.6139],
  mumbai: [72.8777, 19.076],
  bengaluru: [77.5946, 12.9716],
  bangalore: [77.5946, 12.9716],
  hyderabad: [78.4867, 17.385],
  chennai: [80.2707, 13.0827],
  pune: [73.8567, 18.5204],
  ahmedabad: [72.5714, 23.0225],
  jaipur: [75.7873, 26.9124],
  dubai: [55.2708, 25.2048],
  singapore: [103.8198, 1.3521],
  london: [-0.1276, 51.5072],
  "new york": [-74.006, 40.7128],
  "san francisco": [-122.4194, 37.7749],
  toronto: [-79.3832, 43.6532],
  sydney: [151.2093, -33.8688],
};

// Equirectangular projection to 1000 x 500 SVG coordinate space
function projectCoord(lng: number, lat: number): [number, number] {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
  return [x, y];
}

function buildPolygonPath(points: Array<[number, number]>): string {
  return (
    points
      .map(([lng, lat], idx) => {
        const [x, y] = projectCoord(lng, lat);
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ") + " Z"
  );
}

// Simplified geographic continent polygons in [lng, lat]
const WORLD_CONTINENTS: Array<{ id: string; points: Array<[number, number]> }> = [
  {
    id: "north-america",
    points: [
      [-168, 65], [-160, 71], [-135, 70], [-100, 73], [-80, 70], [-65, 62],
      [-55, 52], [-66, 45], [-75, 36], [-81, 30], [-82, 25], [-90, 29],
      [-97, 26], [-96, 19], [-88, 21], [-83, 10], [-78, 8], [-85, 11],
      [-93, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 41], [-125, 49],
      [-136, 58], [-152, 60], [-164, 55],
    ],
  },
  {
    id: "greenland",
    points: [
      [-52, 60], [-42, 60], [-20, 70], [-18, 81], [-50, 82], [-68, 76], [-56, 68],
    ],
  },
  {
    id: "south-america",
    points: [
      [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
      [-41, -22], [-48, -28], [-54, -34], [-63, -41], [-68, -52], [-73, -54],
      [-75, -45], [-72, -33], [-70, -18], [-77, -12], [-81, -5], [-79, 2],
    ],
  },
  {
    id: "europe",
    points: [
      [-9, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [6, 61],
      [15, 69], [28, 71], [42, 68], [58, 69], [60, 55], [48, 45], [38, 45],
      [29, 41], [24, 38], [18, 40], [12, 44], [8, 44], [3, 42], [-5, 36],
    ],
  },
  {
    id: "uk",
    points: [[-6, 50], [1, 51], [1, 53], [-2, 58], [-6, 57], [-5, 52]],
  },
  {
    id: "africa",
    points: [
      [-17, 15], [-13, 28], [-6, 35], [10, 37], [15, 32], [32, 31],
      [35, 25], [43, 12], [51, 12], [49, 2], [41, -4], [40, -14],
      [35, -24], [28, -33], [18, -35], [14, -22], [12, -12], [9, 4],
      [2, 6], [-8, 5], [-16, 11],
    ],
  },
  {
    id: "madagascar",
    points: [[44, -25], [47, -25], [50, -15], [49, -12], [44, -18]],
  },
  {
    id: "asia",
    points: [
      [27, 41], [36, 37], [35, 31], [40, 21], [45, 13], [59, 22], [56, 26],
      [62, 25], [68, 24], [72, 20], [77, 8], [80, 14], [85, 19], [89, 22],
      [92, 21], [96, 16], [100, 13], [104, 2], [104, 10], [109, 13], [108, 21],
      [114, 22], [121, 25], [122, 31], [120, 38], [126, 38], [129, 35],
      [129, 42], [136, 45], [141, 53], [156, 51], [163, 60], [178, 66],
      [170, 70], [135, 72], [105, 76], [85, 74], [65, 70], [58, 55], [45, 42],
    ],
  },
  {
    id: "sri-lanka",
    points: [[80, 9.5], [81.8, 7.5], [80.5, 6], [79.8, 7.8]],
  },
  {
    id: "japan",
    points: [[130, 31], [133, 33], [138, 35], [141, 38], [145, 44], [141, 45], [139, 39], [131, 34]],
  },
  {
    id: "indonesia-sumatra-java",
    points: [[95, 5], [105, -2], [114, -8], [105, -7], [97, 2]],
  },
  {
    id: "australia",
    points: [
      [114, -22], [122, -17], [131, -12], [137, -15], [142, -11], [146, -18],
      [153, -27], [150, -37], [141, -38], [132, -32], [122, -34], [115, -34], [113, -26],
    ],
  },
  {
    id: "new-zealand",
    points: [[173, -35], [178, -38], [172, -44], [167, -46], [170, -41]],
  },
];

export default function VisitorWorldMap({
  analytics,
}: {
  analytics?: VisitorAnalyticsData;
}) {
  const [mapFocus, setMapFocus] = useState<"world" | "india">("world");
  const [selectedCity, setSelectedCity] = useState<CityBreakdownRow | null>(null);

  const totalVisits = analytics?.totalVisits || 0;
  const uniqueCitiesCount = analytics?.uniqueCitiesCount || 0;
  const deviceBreakdown = analytics?.deviceBreakdown || [
    { deviceType: "PC", count: 0, percentage: 0 },
    { deviceType: "Mobile", count: 0, percentage: 0 },
    { deviceType: "Tablet", count: 0, percentage: 0 },
    { deviceType: "Other", count: 0, percentage: 0 },
  ];
  const cityBreakdown = analytics?.cityBreakdown || [];

  const continentPaths = useMemo(
    () => WORLD_CONTINENTS.map((c) => ({ id: c.id, d: buildPolygonPath(c.points) })),
    []
  );

  // Enrich markers with SVG coordinates
  const mapMarkers = useMemo(() => {
    const maxCount = Math.max(1, ...cityBreakdown.map((c) => c.count));
    return cityBreakdown
      .map((row) => {
        let lat = row.latitude;
        let lng = row.longitude;
        if (lat === null || lng === null) {
          const fallback = CITY_COORDS_FALLBACK[row.city.toLowerCase()];
          if (fallback) {
            lng = fallback[0];
            lat = fallback[1];
          }
        }
        if (lat === null || lng === null) return null;
        const [x, y] = projectCoord(lng, lat);
        const radius =
          mapFocus === "india"
            ? 2.2 + (row.count / maxCount) * 2.5
            : 4.5 + (row.count / maxCount) * 7.5;
        return {
          ...row,
          x,
          y,
          radius,
        };
      })
      .filter(Boolean) as Array<CityBreakdownRow & { x: number; y: number; radius: number }>;
  }, [cityBreakdown, mapFocus]);

  const activeMarker = selectedCity || (mapMarkers[0] ?? null);
  const svgViewBox = mapFocus === "india" ? "660 135 155 110" : "0 0 1000 500";

  const renderDeviceIcon = (type: string) => {
    if (type === "PC") return <Monitor className="w-4 h-4 text-blue-600" />;
    if (type === "Mobile") return <Smartphone className="w-4 h-4 text-rose-600" />;
    if (type === "Tablet") return <Tablet className="w-4 h-4 text-purple-600" />;
    return <Cpu className="w-4 h-4 text-amber-600" />;
  };

  const renderDeviceLabel = (type: string) => {
    if (type === "PC") return "PC / Desktop";
    if (type === "Mobile") return "Mobile Phone";
    if (type === "Tablet") return "Tablet";
    return "Other / Smart Devices";
  };

  const renderBarColor = (type: string) => {
    if (type === "PC") return "bg-blue-500";
    if (type === "Mobile") return "bg-rose-500";
    if (type === "Tablet") return "bg-purple-500";
    return "bg-amber-500";
  };

  return (
    <div className="space-y-6">
      {/* World Map + Device Access Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive World Map Card */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-brand-500" />
                <h2 className="text-sm sm:text-base font-bold text-gray-900">
                  Live Visitor World Map (City from IP)
                </h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Geographic distribution of users accessing Venuza ({uniqueCitiesCount}{" "}
                {uniqueCitiesCount === 1 ? "city" : "cities"} tracked, {totalVisits} total{" "}
                {totalVisits === 1 ? "access" : "accesses"})
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setMapFocus("world")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mapFocus === "world"
                    ? "bg-white text-gray-900 shadow-2xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                World View
              </button>
              <button
                type="button"
                onClick={() => setMapFocus("india")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mapFocus === "india"
                    ? "bg-white text-gray-900 shadow-2xs"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                India Focus
              </button>
            </div>
          </div>

          {/* SVG World Map Canvas */}
          <div className="relative bg-gradient-to-b from-slate-900 to-slate-950 p-3 sm:p-4">
            <svg
              viewBox={svgViewBox}
              className="w-full h-64 sm:h-80 rounded-2xl select-none"
              role="img"
              aria-label="World map showing visitor cities"
            >
              {/* Subtle latitude/longitude grid */}
              <g stroke="rgba(148, 163, 184, 0.12)" strokeWidth={mapFocus === "india" ? 0.35 : 0.8}>
                {[-60, -30, 0, 30, 60].map((lat) => {
                  const [, y] = projectCoord(0, lat);
                  return <line key={`lat-${lat}`} x1={0} y1={y} x2={1000} y2={y} />;
                })}
                {[-120, -60, 0, 60, 120].map((lng) => {
                  const [x] = projectCoord(lng, 0);
                  return <line key={`lng-${lng}`} x1={x} y1={0} x2={x} y2={500} />;
                })}
              </g>

              {/* Continent Landmasses */}
              <g>
                {continentPaths.map((c) => (
                  <path
                    key={c.id}
                    d={c.d}
                    fill="#1e293b"
                    stroke="#334155"
                    strokeWidth={mapFocus === "india" ? 0.45 : 1}
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* City Access Markers */}
              <g>
                {mapMarkers.map((m) => {
                  const isActive =
                    activeMarker &&
                    activeMarker.city === m.city &&
                    activeMarker.country === m.country;
                  return (
                    <g
                      key={`${m.city}-${m.country}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedCity(m)}
                      onClick={() => setSelectedCity(m)}
                    >
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r={m.radius * 2.1}
                        fill="rgba(244, 63, 94, 0.22)"
                      />
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r={m.radius}
                        fill={isActive ? "#fbbf24" : "#f43f5e"}
                        stroke="#ffffff"
                        strokeWidth={mapFocus === "india" ? 0.6 : 1.4}
                      />
                      {(isActive || mapFocus === "india" || m.count >= 1) && (
                        <text
                          x={m.x + m.radius + (mapFocus === "india" ? 1.8 : 4)}
                          y={m.y + (mapFocus === "india" ? 1.2 : 3)}
                          fontSize={mapFocus === "india" ? 4.2 : 10}
                          fontWeight="700"
                          fill="#f8fafc"
                          style={{ textShadow: "0 1px 2px rgba(0,0,0,0.9)" }}
                        >
                          {m.city} ({m.count})
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Bottom Map Status / Hovered City Pill */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1">
              {activeMarker ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-rose-400" />
                    {activeMarker.city}, {activeMarker.country}
                  </span>
                  <span className="text-slate-300">
                    <strong className="text-white">{activeMarker.count}</strong> visits (PC:{" "}
                    {activeMarker.pcCount}, Mobile: {activeMarker.mobileCount}, Other:{" "}
                    {activeMarker.tabletCount + activeMarker.otherCount})
                  </span>
                </div>
              ) : (
                <span className="text-slate-400">
                  No visitor IP locations recorded yet — browse the public website to record live visits.
                </span>
              )}

              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Active City
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Selected
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Device Access Breakdown Table (PC, Mobile, Tablet, Other) */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden flex flex-col">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-500" />
                <h2 className="text-sm font-bold text-gray-900">Device Access Breakdown</h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                How many users accessed via PC, Mobile &amp; Other
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold">
              {totalVisits} Total
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-[11px] font-bold uppercase text-gray-400">
                    <th className="py-2.5 pr-2">Device Type</th>
                    <th className="py-2.5 px-2 text-right">Users</th>
                    <th className="py-2.5 pl-2 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {deviceBreakdown.map((row) => (
                    <tr key={row.deviceType} className="hover:bg-gray-50/70 transition-colors">
                      <td className="py-3.5 pr-2">
                        <div className="flex items-center gap-2.5 font-semibold text-gray-800">
                          <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                            {renderDeviceIcon(row.deviceType)}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-gray-900">{row.deviceType}</div>
                            <div className="text-[10px] text-gray-400">
                              {renderDeviceLabel(row.deviceType)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-2 text-right font-black text-gray-900 text-sm">
                        {row.count.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3.5 pl-2 text-right w-24">
                        <div className="text-[11px] font-bold text-gray-700 mb-1">
                          {row.percentage}%
                        </div>
                        <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${renderBarColor(row.deviceType)}`}
                            style={{ width: `${row.percentage}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-gray-200 bg-gray-50/70 font-bold text-gray-900">
                    <td className="py-3 px-2 rounded-l-xl">Total Accesses</td>
                    <td className="py-3 px-2 text-right font-black text-brand-600">
                      {totalVisits.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-2 text-right rounded-r-xl">
                      {totalVisits > 0 ? "100%" : "0%"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* City-wise IP Geolocation Table */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-brand-500" />
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Visitor Access by City (Detected from IP Address)
              </h2>
              <p className="text-xs text-gray-500">
                Click any city row to highlight its location pin on the World Map above.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            Showing top {cityBreakdown.length} {cityBreakdown.length === 1 ? "city" : "cities"}
          </span>
        </div>

        <div className="overflow-x-auto">
          {cityBreakdown.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No city access logs recorded yet. Visits from customers and owners will populate this table automatically.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-bold uppercase text-gray-500">
                  <th className="py-3 px-5">City</th>
                  <th className="py-3 px-4">Country</th>
                  <th className="py-3 px-4 text-right">PC</th>
                  <th className="py-3 px-4 text-right">Mobile</th>
                  <th className="py-3 px-4 text-right">Tablet / Other</th>
                  <th className="py-3 px-4 text-right">Total Access</th>
                  <th className="py-3 px-5 text-right">Last Accessed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cityBreakdown.map((row) => {
                  const isSelected =
                    selectedCity?.city === row.city && selectedCity?.country === row.country;
                  return (
                    <tr
                      key={`${row.city}-${row.country}`}
                      onClick={() => setSelectedCity(row)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-brand-50/60" : "hover:bg-gray-50"
                      }`}
                    >
                      <td className="py-3.5 px-5 font-bold text-gray-900">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                          <span>{row.city}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{row.country}</td>
                      <td className="py-3.5 px-4 text-right font-semibold text-blue-600">
                        {row.pcCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-rose-600">
                        {row.mobileCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-amber-600">
                        {row.tabletCount + row.otherCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-gray-900">
                        {row.count}
                      </td>
                      <td className="py-3.5 px-5 text-right text-gray-400">
                        {row.lastVisit
                          ? new Date(row.lastVisit).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

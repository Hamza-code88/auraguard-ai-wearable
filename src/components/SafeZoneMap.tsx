"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SAFE_ZONE_CENTER } from "@/lib/scenarios";

interface SafeZoneMapProps {
  centerLat?: number;
  centerLng?: number;
  lat: number;
  lng: number;
  insideSafeZone: boolean;
  isCritical: boolean;
  isLiveGps?: boolean;
}

export default function SafeZoneMap({
  centerLat = SAFE_ZONE_CENTER.lat,
  centerLng = SAFE_ZONE_CENTER.lng,
  lat,
  lng,
  insideSafeZone,
  isCritical,
  isLiveGps = false,
}: SafeZoneMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const [layerMode, setLayerMode] = useState<"satellite" | "street">(
    "street"
  );
  const [tilesFailed, setTilesFailed] = useState(false);
  const tileStatsRef = useRef({ loaded: 0, errors: 0 });
  const loadDeadlineRef = useRef<number | null>(null);

  useEffect(() => {
    // Privacy guard: never request remote OSM/Esri map tiles for real device/browser GPS
    if (isLiveGps || !containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }
    ).addTo(map);

    const clearDeadline = () => {
      if (loadDeadlineRef.current !== null) {
        window.clearTimeout(loadDeadlineRef.current);
        loadDeadlineRef.current = null;
      }
    };

    const startDeadline = () => {
      clearDeadline();
      loadDeadlineRef.current = window.setTimeout(() => {
        if (tileStatsRef.current.loaded === 0) {
          setTilesFailed(true);
        }
      }, 8000);
    };

    startDeadline();

    tileLayer.on("tileload", () => {
      tileStatsRef.current.loaded += 1;
      clearDeadline();
      setTilesFailed(false);
    });
    tileLayer.on("tileerror", () => {
      tileStatsRef.current.errors += 1;
      if (tileStatsRef.current.loaded === 0 && tileStatsRef.current.errors >= 2) {
        clearDeadline();
        setTilesFailed(true);
      }
    });

    // Verified Safe Zone radius
    const circle = L.circle([centerLat, centerLng], {
      radius: SAFE_ZONE_CENTER.radiusMeters,
      color: "#10B981",
      weight: 2,
      fillColor: "#10B981",
      fillOpacity: 0.16,
    }).addTo(map);

    const marker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#FFFFFF",
      weight: 2.5,
      fillColor: isCritical ? "#EF4444" : "#10B981",
      fillOpacity: 1,
    }).addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    circleRef.current = circle;
    markerRef.current = marker;

    return () => {
      clearDeadline();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      circleRef.current = null;
      markerRef.current = null;
    };
  }, [isLiveGps]);

  useEffect(() => {
    if (isLiveGps || !mapRef.current || !tileLayerRef.current) return;
    tileStatsRef.current = { loaded: 0, errors: 0 };
    setTilesFailed(false);
    if (loadDeadlineRef.current !== null) {
      window.clearTimeout(loadDeadlineRef.current);
    }
    loadDeadlineRef.current = window.setTimeout(() => {
      if (tileStatsRef.current.loaded === 0) {
        setTilesFailed(true);
      }
    }, 8000);
    const url =
      layerMode === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
    tileLayerRef.current.setUrl(url);
    const attr = mapRef.current.attributionControl;
    if (attr) {
      attr.removeAttribution("© OpenStreetMap");
      attr.removeAttribution("Tiles © Esri");
      attr.addAttribution(
        layerMode === "satellite" ? "Tiles © Esri" : "© OpenStreetMap"
      );
    }
  }, [layerMode]);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !circleRef.current) return;

    circleRef.current.setLatLng([centerLat, centerLng]);
    const pinColor = isCritical || !insideSafeZone ? "#EF4444" : "#10B981";
    markerRef.current.setLatLng([lat, lng]);
    markerRef.current.setStyle({
      fillColor: pinColor,
    });
    if (insideSafeZone) {
      mapRef.current.setView([centerLat, centerLng], 16, {
        animate: true,
      });
    } else {
      const bounds = L.latLngBounds([
        [centerLat, centerLng],
        [lat, lng],
      ]).pad(0.35);
      mapRef.current.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: 16,
        animate: true,
      });
    }
  }, [centerLat, centerLng, lat, lng, insideSafeZone, isCritical]);

  if (isLiveGps) {
    return (
      <div
        role="img"
        aria-label="Local schematic safe zone map"
        className="flex h-[210px] w-full flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 text-center"
      >
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#10B981]/60 bg-[#ECFDF5]">
          <span
            className={`h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
              isCritical || !insideSafeZone ? "bg-[#EF4444]" : "bg-[#10B981]"
            }`}
          />
        </div>
        <p className="mt-2.5 text-[11.5px] font-semibold text-[#0F172A]">
          {insideSafeZone ? "Inside local safe zone" : "Outside local safe zone"}
        </p>
        <p className="mt-0.5 text-[10.5px] text-[#64748B]">
          Local schematic view · no external map tiles requested
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC]">
      <div ref={containerRef} className="h-full w-full" />
      {tilesFailed && (
        <div className="absolute inset-0 z-[350] flex flex-col items-center justify-center bg-[#F8FAFC]/95 px-4 text-center">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#10B981]/60 bg-[#ECFDF5]">
            <span
              className={`h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                isCritical || !insideSafeZone ? "bg-[#EF4444]" : "bg-[#10B981]"
              }`}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-[#475569]">
            Schematic safe zone (map tiles unavailable)
          </p>
          <button
            type="button"
            onClick={() => {
              setTilesFailed(false);
              tileLayerRef.current?.redraw();
            }}
            className="mt-1.5 rounded-full border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-[#0F172A] hover:border-[#0EA5E9]"
          >
            Retry map
          </button>
        </div>
      )}
      <div className="absolute top-2.5 right-2.5 z-[400] inline-flex rounded-full border border-[#E5E7EB] bg-white/95 p-0.5 text-[11px] font-medium shadow-xs backdrop-blur-xs">
        <button
          type="button"
          onClick={() => setLayerMode("satellite")}
          aria-pressed={layerMode === "satellite"}
          className={`rounded-full px-2.5 py-0.5 transition-colors ${
            layerMode === "satellite"
              ? "bg-[#0F172A] text-white"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Satellite
        </button>
        <button
          type="button"
          onClick={() => setLayerMode("street")}
          aria-pressed={layerMode === "street"}
          className={`rounded-full px-2.5 py-0.5 transition-colors ${
            layerMode === "street"
              ? "bg-[#0F172A] text-white"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Street
        </button>
      </div>
    </div>
  );
}

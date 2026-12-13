"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SAFE_ZONE_CENTER } from "@/lib/scenarios";

interface SafeZoneMapProps {
  lat: number;
  lng: number;
  insideSafeZone: boolean;
  isCritical: boolean;
}

export default function SafeZoneMap({
  lat,
  lng,
  insideSafeZone,
  isCritical,
}: SafeZoneMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [SAFE_ZONE_CENTER.lat, SAFE_ZONE_CENTER.lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
    });

    // Clean OpenStreetMap tiles (zero API key watermark)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    // Verified Safe Zone radius
    L.circle([SAFE_ZONE_CENTER.lat, SAFE_ZONE_CENTER.lng], {
      radius: SAFE_ZONE_CENTER.radiusMeters,
      color: "#10B981",
      weight: 1.5,
      fillColor: "#10B981",
      fillOpacity: 0.1,
    }).addTo(map);

    const marker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#FFFFFF",
      weight: 2.5,
      fillColor: isCritical ? "#EF4444" : "#10B981",
      fillOpacity: 1,
    }).addTo(map);

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;

    const pinColor = isCritical || !insideSafeZone ? "#EF4444" : "#10B981";
    markerRef.current.setLatLng([lat, lng]);
    markerRef.current.setStyle({
      fillColor: pinColor,
    });
    if (insideSafeZone) {
      mapRef.current.setView([SAFE_ZONE_CENTER.lat, SAFE_ZONE_CENTER.lng], 16, {
        animate: true,
      });
    } else {
      const bounds = L.latLngBounds([
        [SAFE_ZONE_CENTER.lat, SAFE_ZONE_CENTER.lng],
        [lat, lng],
      ]).pad(0.35);
      mapRef.current.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: 16,
        animate: true,
      });
    }
  }, [lat, lng, insideSafeZone, isCritical]);

  return (
    <div
      ref={containerRef}
      className="h-[210px] w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA]"
    />
  );
}

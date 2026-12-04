import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

export interface GeoCoords {
  lat: number;
  lng: number;
}

let cachedCoords: GeoCoords | null = null;
let geoRequested = false;
const geoListeners = new Set<(coords: GeoCoords | null) => void>();

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km) || km < 0) return '';
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))}m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export function openGoogleMapsDirections(
  lat?: number | null,
  lng?: number | null,
  address?: string
): void {
  const dest =
    lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat},${lng}`
      : encodeURIComponent(address || 'Abuja, Nigeria');
  const url = `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    Linking.openURL(url).catch(() => {});
  }
}

export function useUserGeo(): { coords: GeoCoords | null } {
  const [coords, setCoords] = useState<GeoCoords | null>(cachedCoords);

  useEffect(() => {
    const listener = (next: GeoCoords | null) => setCoords(next);
    geoListeners.add(listener);

    if (cachedCoords) {
      setCoords(cachedCoords);
    } else if (!geoRequested && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      geoRequested = true;
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const next: GeoCoords = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            };
            cachedCoords = next;
            geoListeners.forEach((fn) => fn(next));
          },
          () => {
            // Permission denied or unavailable — fail silently
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
        );
      } catch {
        // Ignore geolocation errors in restricted webviews
      }
    }

    return () => {
      geoListeners.delete(listener);
    };
  }, []);

  return { coords };
}

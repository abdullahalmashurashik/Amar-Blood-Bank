import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';

const pinIcon = new L.DivIcon({
    html: `<div class="bg-red-600 p-2 rounded-full border-2 border-white shadow-lg text-white"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>`,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
});

function LocationMarker({ position, setPosition }: { position: {lat: number, lng: number} | null, setPosition: (p: {lat: number, lng: number}) => void }) {
  useMapEvents({
    click(e) {
      setPosition({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  return position === null ? null : (
    <Marker position={position} icon={pinIcon}></Marker>
  );
}

interface LocationPickerMapProps {
    value: { lat: number, lng: number } | null;
    onChange: (location: { lat: number, lng: number }) => void;
}

export default function LocationPickerMap({ value, onChange }: LocationPickerMapProps) {
    const defaultCenter = { lat: 24.7667, lng: 90.2667 }; // Muktagacha
    
    return (
        <div className="h-64 w-full rounded-2xl overflow-hidden border-2 border-gray-100 z-10">
            <MapContainer center={value || defaultCenter} zoom={13} scrollWheelZoom={true} className="w-full h-full z-10">
                <TileLayer
                    attribution='&copy; OpenStreetMap'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <LocationMarker position={value} setPosition={onChange} />
            </MapContainer>
        </div>
    );
}

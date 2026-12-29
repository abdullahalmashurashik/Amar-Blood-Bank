import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Donor, BloodRequest } from '@/src/types';
import { Phone, Droplet, MapPin, Filter, Search, Users, Activity } from 'lucide-react';

// Custom icons
const donorIcon = new L.DivIcon({
    html: `<div class="bg-blue-600 p-2 rounded-full border-2 border-white shadow-lg text-white"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></div>`,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
});

const requestIcon = new L.DivIcon({
    html: `<div class="bg-red-600 p-2 rounded-full border-2 border-white shadow-lg text-white animate-bounce"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg></div>`,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
});

interface UnifiedMapProps {
    donors: Donor[];
    requests?: BloodRequest[];
    userLocation: { lat: number, lng: number } | null;
}

const UnifiedMap: React.FC<UnifiedMapProps> = ({ donors, requests = [], userLocation }) => {
    const center: [number, number] = [24.7667, 90.2667]; // Muktagacha center

    // Map filters state
    const [selectedGroup, setSelectedGroup] = useState<string>('All');
    const [entityFilter, setEntityFilter] = useState<'All' | 'Donors' | 'Requests'>('All');
    const [searchQuery, setSearchQuery] = useState<string>('');

    // Apply filters
    const filteredDonors = donors.filter(donor => {
        if (entityFilter === 'Requests') return false;
        const matchesGroup = selectedGroup === 'All' || donor.bloodGroup === selectedGroup;
        const matchesSearch = !searchQuery || 
            (donor.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (donor.area || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (donor.upazila || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesGroup && matchesSearch;
    });

    const filteredRequests = requests.filter(req => {
        if (entityFilter === 'Donors') return false;
        const matchesGroup = selectedGroup === 'All' || req.bloodGroup === selectedGroup;
        const matchesSearch = !searchQuery || 
            (req.patientName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.patientProblem || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.hospital || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.patientArea || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.patientUpazila || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesGroup && matchesSearch;
    });

    return (
        <div className="relative h-[480px] w-full rounded-[32px] overflow-hidden border border-gray-100 shadow-xl flex flex-col">
            {/* Top Interactive Filter Bar */}
            <div className="absolute top-4 left-4 z-[1000] bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-gray-100 flex flex-wrap gap-2 max-w-[calc(100%-120px)] sm:max-w-[70%]">
                {/* Search */}
                <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 border border-gray-100 rounded-xl w-36 sm:w-44">
                    <Search size={12} className="text-gray-400 shrink-0" />
                    <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="নাম বা এলাকা খুঁজুন..."
                        className="bg-transparent text-[11px] font-bold text-gray-700 outline-none w-full"
                    />
                </div>

                {/* Blood Group Select */}
                <div className="flex items-center gap-1 px-2 py-1 bg-gray-50 border border-gray-100 rounded-xl">
                    <Droplet size={12} className="text-red-500 fill-red-500 shrink-0" />
                    <select 
                        value={selectedGroup}
                        onChange={(e) => setSelectedGroup(e.target.value)}
                        className="bg-transparent text-[11px] font-bold text-gray-700 outline-none cursor-pointer"
                    >
                        <option value="All">সকল গ্রুপ</option>
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'].map(g => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                </div>

                {/* Filter Type (Donors vs Requests) */}
                <div className="flex items-center gap-1 px-2 py-1 bg-gray-50 border border-gray-100 rounded-xl">
                    <Filter size={12} className="text-blue-500 shrink-0" />
                    <select 
                        value={entityFilter}
                        onChange={(e) => setEntityFilter(e.target.value as any)}
                        className="bg-transparent text-[11px] font-bold text-gray-700 outline-none cursor-pointer"
                    >
                        <option value="All">সব দেখান</option>
                        <option value="Donors">শুধু দাতা</option>
                        <option value="Requests">শুধু রিকোয়েস্ট</option>
                    </select>
                </div>
            </div>

            {/* Map Legend Overlay */}
            <div className="absolute top-4 right-4 z-[1000] bg-white/90 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-gray-100 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-blue-600 rounded-full" />
                    <span className="text-[9px] font-black text-gray-600 uppercase tracking-wider">রক্তদাতা ({filteredDonors.filter(d => d.location).length})</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-600 rounded-full" />
                    <span className="text-[9px] font-black text-gray-600 uppercase tracking-wider">রিকোয়েস্ট ({filteredRequests.filter(r => r.location && r.status !== 'Completed').length})</span>
                </div>
            </div>

            <MapContainer center={center} zoom={13} className="h-full w-full">
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                
                {userLocation && (
                    <Circle 
                        center={userLocation} 
                        radius={5000} 
                        pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.05, weight: 1, dashArray: '5, 5' }} 
                    />
                )}
                
                {/* Donors */}
                {filteredDonors.filter(d => d.location).map(donor => (
                    <Marker 
                        key={donor.uid} 
                        position={[donor.location!.lat, donor.location!.lng]}
                        icon={donorIcon}
                    >
                        <Popup>
                            <div className="p-2 min-w-[150px]">
                                <p className="font-black text-gray-900 text-sm">{donor.name}</p>
                                <div className="flex items-center gap-1.5 mt-1">
                                    <Droplet size={12} className="text-red-500 fill-red-500" />
                                    <span className="text-xs font-black text-red-600">{donor.bloodGroup}</span>
                                </div>
                                <div className="flex items-center gap-1.5 mt-1">
                                    <MapPin size={12} className="text-gray-400" />
                                    <span className="text-[10px] text-gray-500 font-bold">{donor.area || donor.union}</span>
                                </div>
                                <a href={`tel:${donor.phone}`} className="flex items-center justify-center gap-2 w-full bg-blue-600 text-white py-2 rounded-xl text-xs font-black mt-3 hover:bg-blue-700 transition-colors">
                                    <Phone size={12} /> কল দিন
                                </a>
                            </div>
                        </Popup>
                    </Marker>
                ))}

                {/* Requests */}
                {filteredRequests.filter(r => r.location && r.status !== 'Completed').map(req => (
                    <Marker 
                        key={req.id} 
                        position={[req.location!.lat, req.location!.lng]}
                        icon={requestIcon}
                    >
                        <Popup>
                            <div className="p-2 min-w-[180px]">
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-[10px] font-black uppercase text-white bg-red-600 px-2 py-0.5 rounded-md">Urgent</span>
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{req.bloodGroup}</span>
                                </div>
                                <p className="font-black text-gray-900 text-sm leading-tight">{req.patientName}</p>
                                <p className="text-[11px] font-bold text-red-600 mt-0.5">{req.patientProblem}</p>
                                
                                <div className="flex items-center gap-1.5 mt-2 text-gray-500">
                                    <MapPin size={12} />
                                    <span className="text-[10px] font-bold leading-tight">{req.hospital}</span>
                                </div>

                                <a href={`tel:${req.contactPhone}`} className="flex items-center justify-center gap-2 w-full bg-red-600 text-white py-2 rounded-xl text-xs font-black mt-3 hover:bg-red-700 transition-colors">
                                    <Phone size={12} /> যোগাযোগ করুন
                                </a>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>
        </div>
    );
};

export default UnifiedMap;

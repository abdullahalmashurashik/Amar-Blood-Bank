import React, { useState } from 'react';
import { Donor, BloodRequest } from '@/src/types';
import { doc, deleteDoc, updateDoc, collection, addDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { PATIENT_PROBLEMS, MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { Trash2, CheckCircle2, UserPlus, Clock, Search, Edit2, X, Save } from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATIONS = ['নিজে', 'ভাই', 'বোন', 'ছেলে', 'মেয়ে', 'বাবা', 'মা', 'বন্ধু', 'আত্মীয়'];

export default function AdminDashboard({ donors, bloodRequests, onUpdate }: { donors: Donor[], bloodRequests: BloodRequest[], onUpdate: () => void }) {
  const [activeTab, setActiveTab] = useState<'donors' | 'requests'>('requests');
  const [loading, setLoading] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  
  // Editing State
  const [editingDonorId, setEditingDonorId] = useState<string | null>(null);
  const [editDonorData, setEditDonorData] = useState<Partial<Donor>>({});
  
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editRequestData, setEditRequestData] = useState<Partial<BloodRequest>>({});

  const handleDeleteDonor = async (id: string) => {
    if (confirm('রক্তদাতাকে মুছে ফেলতে চান?')) {
      await deleteDoc(doc(db, 'donors', id));
      onUpdate();
    }
  };

  const handleUpdateDonor = async () => {
    if (!editingDonorId) return;
    setLoading(true);
    try {
        let locationType: 'city_corporation' | 'union' | undefined;
        if (editDonorData.upazila === "ময়মনসিংহ সদর" && editDonorData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (editDonorData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        await updateDoc(doc(db, 'donors', editingDonorId), { ...editDonorData, locationType: locationType || null });
        setEditingDonorId(null);
        onUpdate();
    } finally {
        setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: 'Pending' | 'Completed') => {
    await updateDoc(doc(db, 'requests', id), { status });
    onUpdate();
  };

  const handleDeleteRequest = async (id: string) => {
    if (confirm('রিকোয়েস্ট মুছে ফেলতে চান?')) {
      await deleteDoc(doc(db, 'requests', id));
      onUpdate();
    }
  };

  const handleUpdateRequest = async () => {
    if (!editingRequestId) return;
    setLoading(true);
    try {
        await updateDoc(doc(db, 'requests', editingRequestId), editRequestData);
        setEditingRequestId(null);
        onUpdate();
    } finally {
        setLoading(false);
    }
  };

  const filteredDonors = donors.filter(d => {
    const s = donorSearch.toLowerCase();
    const name = (d.name || '').toLowerCase();
    const phone = d.phone || '';
    const area = (d.area || '').toLowerCase();
    const district = (d.district || '').toLowerCase();
    const upazila = (d.upazila || '').toLowerCase();
    const union = (d.union || '').toLowerCase();
    
    return name.includes(s) || 
           phone.includes(s) || 
           area.includes(s) || 
           union.includes(s) ||
           district.includes(s) ||
           upazila.includes(s);
  });

  return (
    <div className="flex flex-col gap-6">
        {/* Navigation Tabs */}
        <nav className="bg-white border-2 border-red-50 rounded-2xl p-1.5 flex gap-1.5 shadow-sm">
            <button 
                onClick={() => setActiveTab('requests')} 
                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    activeTab === 'requests' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-red-50'
                }`}
            >
                <Clock size={14} /> রিকোয়েস্ট ম্যানেজ
            </button>
            <button 
                onClick={() => setActiveTab('donors')} 
                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    activeTab === 'donors' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-red-50'
                }`}
            >
                <UserPlus size={14} /> মেম্বার লিস্ট
            </button>
        </nav>

        {activeTab === 'donors' && (
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                    <h2 className="text-xl font-black text-gray-800 px-1">রক্তদাতা ম্যানেজমেন্ট</h2>
                    <div className="relative">
                        <input 
                            type="text"
                            placeholder="সদস্য খুঁজুন (নাম বা ফোন)..."
                            value={donorSearch}
                            onChange={(e) => setDonorSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-white border border-gray-100 rounded-2xl text-sm shadow-sm focus:ring-2 focus:ring-red-100 outline-none"
                        />
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                    {filteredDonors.map(donor => (
                        <div key={donor.uid} className={`bg-white p-4 rounded-3xl shadow-sm border transition-all ${editingDonorId === donor.uid ? 'border-red-200 ring-2 ring-red-50' : 'border-gray-100'}`}>
                            {editingDonorId === donor.uid ? (
                                <div className="flex flex-col gap-3">
                                    <h4 className="font-bold text-red-600 text-xs uppercase px-1">মেম্বার তথ্য এডিট করুন</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editDonorData.name || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, name: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="নাম"
                                        />
                                        <input 
                                            value={editDonorData.phone || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, phone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ফোন"
                                        />
                                        <input 
                                            value={editDonorData.email || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, email: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ইমেইল"
                                        />
                                        <input 
                                            value={editDonorData.facebookURL || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, facebookURL: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ফেসবুক লিংক"
                                        />
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">রক্তের গ্রুপ</label>
                                            <CustomSelect 
                                                label="রক্তের গ্রুপ"
                                                value={editDonorData.bloodGroup || ''}
                                                options={BLOOD_GROUPS}
                                                onChange={val => setEditDonorData({...editDonorData, bloodGroup: val})}
                                                placeholder="রক্তের গ্রুপ"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">সর্বশেষ রক্তদান</label>
                                            <input 
                                                type="date"
                                                value={editDonorData.lastDonationDate || ''} 
                                                onChange={e => setEditDonorData({...editDonorData, lastDonationDate: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <CustomSelect 
                                            label="বিভাগ"
                                            value={editDonorData.division || ''}
                                            options={Object.keys(LOCATIONS)}
                                            onChange={val => setEditDonorData({...editDonorData, division: val, district: ''})}
                                            placeholder="বিভাগ"
                                        />
                                        <CustomSelect 
                                            label="জেলা"
                                            value={editDonorData.district || ''}
                                            options={editDonorData.division ? LOCATIONS[editDonorData.division as keyof typeof LOCATIONS] : []}
                                            onChange={val => setEditDonorData({...editDonorData, district: val})}
                                            placeholder="জেলা"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <CustomSelect 
                                             label="উপজেলা"
                                             value={editDonorData.upazila || ''} 
                                             options={editDonorData.district ? (UPAZILAS[editDonorData.district] || []) : []}
                                             onChange={val => setEditDonorData({...editDonorData, upazila: val, union: '', area: ''})}
                                             placeholder="উপজেলা"
                                        />
                                        {editDonorData.upazila && UNIONS[editDonorData.upazila] ? (
                                            <CustomSelect 
                                                 label="ইউনিয়ন/এলাকা"
                                                 value={editDonorData.union || ''} 
                                                 options={UNIONS[editDonorData.upazila]}
                                                 onChange={val => setEditDonorData({...editDonorData, union: val, area: ''})}
                                                 placeholder="ইউনিয়ন নির্বাচন করুন"
                                            />
                                        ) : (
                                            <input 
                                                 value={editDonorData.union || ''} 
                                                 onChange={e => setEditDonorData({...editDonorData, union: e.target.value})}
                                                 className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                 placeholder="ইউনিয়ন"
                                            />
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                        {editDonorData.upazila === "মুক্তাগাছা" && editDonorData.union && MUKTAGACHA_DATA[editDonorData.union as keyof typeof MUKTAGACHA_DATA] ? (
                                            <CustomSelect 
                                                label="এলাকা"
                                                value={editDonorData.area || ''}
                                                options={MUKTAGACHA_DATA[editDonorData.union as keyof typeof MUKTAGACHA_DATA]}
                                                onChange={val => setEditDonorData({...editDonorData, area: val})}
                                                placeholder="এলাকা"
                                            />
                                        ) : (
                                            <input 
                                                value={editDonorData.area || ''} 
                                                onChange={e => setEditDonorData({...editDonorData, area: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                placeholder="এলাকা/গ্রাম" 
                                            />
                                        )}
                                    </div>
                                    <div className="flex gap-2 mt-1">
                                        <button 
                                            onClick={handleUpdateDonor}
                                            disabled={loading}
                                            className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-100 active:scale-95 transition-all"
                                        >
                                            <Save size={14} /> {loading ? 'আপডেট হচ্ছে...' : 'সেভ করুন'}
                                        </button>
                                        <button 
                                            onClick={() => setEditingDonorId(null)}
                                            className="px-4 bg-gray-100 text-gray-500 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
                                        >
                                            <X size={14} /> বাতিল
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-between items-center group">
                                    <div className="flex gap-4 items-center">
                                        <div className="shrink-0 relative flex flex-col items-center">
                                            <div className="w-14 h-14 rounded-full border-2 border-red-600 p-0.5 bg-white overflow-hidden shadow-sm">
                                                {donor.photoURL ? (
                                                    <img src={donor.photoURL} alt={donor.name} className="w-full h-full rounded-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-xl">
                                                        {(donor.name || '?').charAt(0)}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 bg-white px-3 py-1 rounded-full shadow-lg border border-red-50 flex items-center justify-center z-10 min-w-[36px]">
                                                <span className="text-[12px] font-black text-red-600 leading-none">{donor.bloodGroup || '?'}</span>
                                            </div>
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-bold text-gray-900 leading-tight truncate">{donor.name || 'অজ্ঞাত সদস্য'}</h4>
                                            <p className="text-[11px] text-gray-500 font-medium truncate">
                                                📞 <a href={`tel:${donor.phone}`} className="hover:underline">{donor.phone || 'নম্বর নেই'}</a>
                                            </p>
                                            <p className="text-[10px] text-red-600 font-bold uppercase tracking-tighter truncate">
                                                {donor.area || 'এলাকা নেই'}, {donor.union || 'ইউনিয়ন নেই'}
                                                {(donor.upazila || donor.district) && (
                                                  <>
                                                    {donor.upazila && `, ${donor.upazila}`}
                                                    {donor.district && `, ${donor.district}`}
                                                  </>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => {
                                            setEditingDonorId(donor.uid);
                                            setEditDonorData(donor);
                                        }} 
                                        className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                        title="এডিট করুন"
                                    >
                                        <Edit2 size={18} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                    {filteredDonors.length === 0 && (
                        <div className="text-center py-10 text-gray-400 italic text-sm">কোনো রক্তদাতা পাওয়া যায়নি</div>
                    )}
                </div>
            </div>
        )}

        {activeTab === 'requests' && (
            <div className="flex flex-col gap-6">
                <div className="flex justify-between items-end px-1">
                    <h2 className="text-xl font-black text-gray-800">রক্তের রিকোয়েস্ট</h2>
                    {bloodRequests.some(r => r.status === 'Completed') && (
                        <button 
                            onClick={async () => {
                                if (confirm('সব সম্পন্ন হওয়া রিকোয়েস্ট মুছে ফেলতে চান?')) {
                                    const completed = bloodRequests.filter(r => r.status === 'Completed');
                                    for (const r of completed) {
                                        await deleteDoc(doc(db, 'requests', r.id!));
                                    }
                                    onUpdate();
                                }
                            }}
                            className="text-[10px] text-red-600 font-black px-3 py-1.5 rounded-xl border border-red-100 bg-red-50 hover:bg-red-100 transition-colors"
                        >
                            সব সম্পন্ন মুছুন
                        </button>
                    )}
                </div>

                <div className="flex flex-col gap-4">
                    {bloodRequests.map(req => (
                        <div key={req.id} className={`bg-white p-5 rounded-3xl shadow-sm border transition-all ${
                            req.status === 'Completed' ? 'border-emerald-100 bg-emerald-50/10' : 'border-gray-100'
                        } ${editingRequestId === req.id ? 'border-red-200 ring-2 ring-red-50' : ''}`}>
                            
                            {editingRequestId === req.id ? (
                                <div className="flex flex-col gap-3">
                                    <h4 className="font-bold text-red-600 text-xs uppercase px-1">রিকোয়েস্ট তথ্য এডিট করুন</h4>
                                    <input 
                                        value={editRequestData.patientProblem} 
                                        onChange={e => setEditRequestData({...editRequestData, patientProblem: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="রোগীর সমস্যা"
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <select 
                                            value={editRequestData.bloodGroup} 
                                            onChange={e => setEditRequestData({...editRequestData, bloodGroup: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none bg-white"
                                        >
                                            {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                        </select>
                                        <input 
                                            value={editRequestData.contactPhone} 
                                            onChange={e => setEditRequestData({...editRequestData, contactPhone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ফোন"
                                        />
                                    </div>
                                    <input 
                                        value={editRequestData.hospital} 
                                        onChange={e => setEditRequestData({...editRequestData, hospital: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="হাসপাতাল/ঠিকানা"
                                    />
                                    <div className="flex gap-2 mt-1">
                                        <button 
                                            onClick={handleUpdateRequest}
                                            disabled={loading}
                                            className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-100 active:scale-95 transition-all"
                                        >
                                            <Save size={14} /> {loading ? 'আপডেট হচ্ছে...' : 'সেভ করুন'}
                                        </button>
                                        <button 
                                            onClick={() => setEditingRequestId(null)}
                                            className="px-4 bg-gray-100 text-gray-500 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
                                        >
                                            <X size={14} /> বাতিল
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex flex-col gap-0.5">
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-black text-gray-900">{req.patientProblem}</h4>
                                                <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-lg text-[10px] font-black">{req.bloodGroup}</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 font-medium">হাসপাতাল: {req.hospital}</p>
                                        </div>
                                        <div className="flex gap-1">
                                            <button 
                                                onClick={() => {
                                                    setEditingRequestId(req.id!);
                                                    setEditRequestData(req);
                                                }} 
                                                className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                            <button 
                                                onClick={() => handleDeleteRequest(req.id!)} 
                                                className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                    
                                    <div className="bg-gray-50/50 p-2.5 rounded-2xl flex justify-between items-center mb-4">
                                        <div className="flex flex-col">
                                            <span className="text-[9px] text-gray-400 font-bold uppercase">যোগাযোগ</span>
                                            <span className="text-xs font-bold text-gray-700">
                                                <a href={`tel:${req.contactPhone}`} className="hover:underline">{req.contactPhone}</a>
                                            </span>
                                        </div>
                                        {req.status === 'Completed' ? (
                                            <div className="flex items-center gap-1.5 text-emerald-600">
                                                <CheckCircle2 size={14} />
                                                <span className="text-[10px] font-black">সম্পন্ন</span>
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={() => handleUpdateStatus(req.id!, 'Completed')} 
                                                className="bg-emerald-600 text-white px-4 py-1.5 rounded-xl text-[10px] font-black shadow-lg shadow-emerald-100 active:scale-95 transition-all"
                                            >
                                                সম্পন্ন করুন
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                    {bloodRequests.length === 0 && (
                        <div className="text-center py-10 text-gray-400 italic text-sm">কোনো রিকোয়েস্ট নেই</div>
                    )}
                </div>
            </div>
        )}
    </div>
  );
}

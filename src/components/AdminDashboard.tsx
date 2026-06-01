import React, { useState, useEffect } from 'react';
import { Donor, BloodRequest, Admin } from '@/src/types';
import { doc, deleteDoc, updateDoc, collection, addDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { PATIENT_PROBLEMS, MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { Trash2, CheckCircle2, UserPlus, Clock, Search, Edit2, X, Save, ShieldCheck, Mail, Lock, Download } from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATIONS = ['নিজে', 'ভাই', 'বোন', 'ছেলে', 'মেয়ে', 'বাবা', 'মা', 'বন্ধু', 'আত্মীয়'];

export default function AdminDashboard({ donors, bloodRequests, onUpdate, currentAdmin }: { donors: Donor[], bloodRequests: BloodRequest[], onUpdate: () => void, currentAdmin: Admin }) {
  const [activeTab, setActiveTab] = useState<'donors' | 'requests' | 'admins'>('requests');
  const [loading, setLoading] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  
  // Admin Management State
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const isSuperAdmin = currentAdmin.role === 'super_admin';

  useEffect(() => {
    if (isSuperAdmin && activeTab === 'admins') {
       const unsub = onSnapshot(collection(db, 'admins'), (snapshot) => {
         setAdmins(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Admin)));
       }, (error) => {
         console.error("Admins listener error:", error);
       });
       return unsub;
    }
  }, [isSuperAdmin, activeTab]);

  const handleAddAdmin = async () => {
    if (!newAdminEmail || !newAdminPassword) {
        alert('ইমেইল এবং পাসওয়ার্ড প্রদান করুন');
        return;
    }
    setLoading(true);
    try {
      const adminEmail = newAdminEmail.toLowerCase().trim();
      await setDoc(doc(db, 'admins', adminEmail), {
        email: adminEmail,
        password: newAdminPassword,
        role: 'admin',
        createdAt: serverTimestamp()
      });
      setNewAdminEmail('');
      setNewAdminPassword('');
      alert('নতুন এডমিন সফলভাবে যোগ করা হয়েছে');
    } catch (e: any) {
      console.error(e);
      alert('এডমিন যোগ করতে ব্যর্থ হয়েছে: ' + (e.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }

  const handleDeleteAdmin = async (id: string) => {
     if (confirm('এই এডমিনকে মুছে ফেলতে চান?')) {
        try {
          await deleteDoc(doc(db, 'admins', id));
        } catch (e: any) {
          alert('ডিলিট করতে ব্যর্থ: ' + (e.message || 'Permission denied'));
        }
     }
  }
  
  // Editing State
  const [editingDonorId, setEditingDonorId] = useState<string | null>(null);
  const [editDonorData, setEditDonorData] = useState<Partial<Donor>>({});
  
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editRequestData, setEditRequestData] = useState<Partial<BloodRequest>>({});

  const handleDeleteDonor = async (id: string) => {
    if (confirm('রক্তদাতাকে মুছে ফেলতে চান?')) {
      try {
        await deleteDoc(doc(db, 'donors', id));
        onUpdate();
      } catch (e: any) {
        alert('রক্তদাতা মুছতে ব্যর্থ: ' + (e.message || 'Permission denied'));
      }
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
    } catch (e: any) {
        alert('আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
    } finally {
        setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: 'Pending' | 'Completed') => {
    try {
      await updateDoc(doc(db, 'requests', id), { status });
      onUpdate();
    } catch (e: any) {
      alert('স্ট্যাটাস আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
    }
  };

  const handleDeleteRequest = async (id: string) => {
    if (confirm('রিকোয়েস্ট মুছে ফেলতে চান?')) {
      try {
        await deleteDoc(doc(db, 'requests', id));
        onUpdate();
      } catch (e: any) {
        alert('রিকোয়েস্ট মুছতে ব্যর্থ: ' + (e.message || 'Permission denied'));
      }
    }
  };

  const handleUpdateRequest = async () => {
    if (!editingRequestId) return;
    setLoading(true);
    try {
        await updateDoc(doc(db, 'requests', editingRequestId), {
            ...editRequestData,
            updatedAt: serverTimestamp()
        });
        setEditingRequestId(null);
        onUpdate();
    } catch (e: any) {
        alert('আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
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

  const handleExportDonorsCSV = () => {
    const headers = ['Name', 'Phone', 'Email', 'Blood Group', 'Division', 'District', 'Upazila', 'Union', 'Area', 'Last Donation Date', 'Facebook URL'];
    
    const csvContent = [
      headers.join(','),
      ...filteredDonors.map(donor => [
        `"${donor.name || ''}"`,
        `"${donor.phone || ''}"`,
        `"${donor.email || ''}"`,
        `"${donor.bloodGroup || ''}"`,
        `"${donor.division || ''}"`,
        `"${donor.district || ''}"`,
        `"${donor.upazila || ''}"`,
        `"${donor.union || ''}"`,
        `"${donor.area || ''}"`,
        `"${donor.lastDonationDate || ''}"`,
        `"${donor.facebookURL || ''}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute('download', 'donors_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportDonorsJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredDonors, null, 2));
    const link = document.createElement('a');
    link.href = dataStr;
    link.setAttribute('download', 'donors_export.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col gap-6">
        {/* Navigation Tabs */}
        <nav className="bg-white border-2 border-red-50 rounded-2xl p-1.5 flex gap-1.5 shadow-sm overflow-x-auto">
            <button 
                onClick={() => setActiveTab('requests')} 
                className={`flex-1 min-w-[120px] py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    activeTab === 'requests' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-red-50'
                }`}
            >
                <Clock size={14} /> রিকোয়েস্ট
            </button>
            <button 
                onClick={() => setActiveTab('donors')} 
                className={`flex-1 min-w-[120px] py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    activeTab === 'donors' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-red-50'
                }`}
            >
                <UserPlus size={14} /> মেম্বার লিস্ট
            </button>
            {isSuperAdmin && (
                <button 
                    onClick={() => setActiveTab('admins')} 
                    className={`flex-1 min-w-[120px] py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                        activeTab === 'admins' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-red-50'
                    }`}
                >
                    <ShieldCheck size={14} /> এডমিন সেটআপ
                </button>
            )}
        </nav>

        {activeTab === 'donors' && (
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-center px-1">
                        <h2 className="text-xl font-black text-gray-800">রক্তদাতা ম্যানেজমেন্ট</h2>
                        <div className="flex gap-2">
                             <button onClick={handleExportDonorsJSON} className="text-[10px] bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1 transition-all"><Download size={12}/> JSON</button>
                             <button onClick={handleExportDonorsCSV} className="text-[10px] bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1 transition-all"><Download size={12}/> CSV</button>
                        </div>
                    </div>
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
                                        <div className="flex gap-1">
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
                                            <button 
                                                onClick={() => handleDeleteDonor(donor.id || donor.uid)}
                                                className="p-2.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
                                                title="মুছে ফেলুন"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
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
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] text-gray-400 ml-1 font-bold">রোগীর সমস্যা</label>
                                            <CustomSelect 
                                                label="সমস্যা নির্বাচন করুন"
                                                value={editRequestData.patientProblem || ''}
                                                options={PATIENT_PROBLEMS}
                                                onChange={val => setEditRequestData({...editRequestData, patientProblem: val})}
                                                placeholder="রোগীর সমস্যা"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্তের গ্রুপ</label>
                                            <CustomSelect 
                                                label="রক্তের গ্রুপ"
                                                value={editRequestData.bloodGroup || ''}
                                                options={BLOOD_GROUPS}
                                                onChange={val => setEditRequestData({...editRequestData, bloodGroup: val})}
                                                placeholder="রক্তের গ্রুপ"
                                            />
                                        </div>
                                    </div>

                                    {/* Patient Address Edit */}
                                    <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100 flex flex-col gap-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase px-1">রোগীর ঠিকানা</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <CustomSelect 
                                                label="বিভাগ"
                                                value={editRequestData.patientDivision || ''}
                                                options={Object.keys(LOCATIONS)}
                                                onChange={val => setEditRequestData({...editRequestData, patientDivision: val, patientDistrict: '', patientUpazila: '', patientUnion: '', patientArea: ''})}
                                                placeholder="বিভাগ"
                                            />
                                            <CustomSelect 
                                                label="জেলা"
                                                value={editRequestData.patientDistrict || ''}
                                                options={editRequestData.patientDivision ? LOCATIONS[editRequestData.patientDivision as keyof typeof LOCATIONS] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientDistrict: val, patientUpazila: '', patientUnion: '', patientArea: ''})}
                                                placeholder="জেলা"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <CustomSelect 
                                                label="উপজেলা"
                                                value={editRequestData.patientUpazila || ''}
                                                options={editRequestData.patientDistrict ? UPAZILAS[editRequestData.patientDistrict] || [] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientUpazila: val, patientUnion: '', patientArea: ''})}
                                                placeholder="উপজেলা"
                                            />
                                            <CustomSelect 
                                                label="ইউনিয়ন"
                                                value={editRequestData.patientUnion || ''}
                                                options={editRequestData.patientUpazila ? UNIONS[editRequestData.patientUpazila] || [] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientUnion: val, patientArea: ''})}
                                                placeholder="ইউনিয়ন"
                                            />
                                        </div>
                                        {editRequestData.patientUnion && MUKTAGACHA_DATA[editRequestData.patientUnion as keyof typeof MUKTAGACHA_DATA] ? (
                                            <CustomSelect 
                                                label="এলাকা"
                                                value={editRequestData.patientArea || ''}
                                                options={MUKTAGACHA_DATA[editRequestData.patientUnion as keyof typeof MUKTAGACHA_DATA]}
                                                onChange={val => setEditRequestData({...editRequestData, patientArea: val})}
                                                placeholder="এলাকা"
                                            />
                                        ) : (
                                            <input 
                                                value={editRequestData.patientArea || ''} 
                                                onChange={e => setEditRequestData({...editRequestData, patientArea: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                placeholder="এলাকার নাম"
                                            />
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editRequestData.contactPhone} 
                                            onChange={e => setEditRequestData({...editRequestData, contactPhone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500 font-bold"
                                            placeholder="ফোন"
                                        />
                                        <input 
                                            value={editRequestData.hospital} 
                                            onChange={e => setEditRequestData({...editRequestData, hospital: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="হাসপাতাল/ঠিকানা"
                                        />
                                    </div>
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
                                            {req.patientArea || req.patientUnion || req.patientUpazila || req.patientDistrict || req.patientDivision ? (
                                                <p className="text-[10px] text-gray-400 font-bold truncate max-w-[180px]">
                                                    ঠিকানা: {[req.patientArea, req.patientUnion, req.patientUpazila, req.patientDistrict].filter(Boolean).join(', ')}
                                                </p>
                                            ) : req.patientAddress && (
                                                <p className="text-[10px] text-gray-400 font-bold">ঠিকানা: {req.patientAddress}</p>
                                            )}
                                            <p className="text-[11px] text-gray-500 font-medium">হাসপাতাল: {req.hospital}</p>
                                        </div>
                                        <div className="flex gap-1">
                                            <button 
                                                onClick={() => {
                                                    setEditingRequestId(req.id!);
                                                    setEditRequestData(req);
                                                }} 
                                                className="p-2.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                            <button 
                                                onClick={() => handleDeleteRequest(req.id!)} 
                                                className="p-2.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition-all"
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

        {activeTab === 'admins' && isSuperAdmin && (
            <div className="flex flex-col gap-6">
                <div className="bg-white p-6 rounded-3xl border border-red-100 shadow-sm flex flex-col gap-4">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="bg-red-50 p-2 rounded-xl">
                            <ShieldCheck className="text-red-600" size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-800">নতুন এডমিন যোগ করুন</h3>
                    </div>
                    
                    <div className="space-y-3">
                        <div className="relative">
                            <input 
                                type="email"
                                placeholder="এডমিন ইমেইল"
                                value={newAdminEmail}
                                onChange={(e) => setNewAdminEmail(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-red-100"
                            />
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                        <div className="relative">
                            <input 
                                type="text"
                                placeholder="পাসওয়ার্ড সেট করুন"
                                value={newAdminPassword}
                                onChange={(e) => setNewAdminPassword(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-red-100"
                            />
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                        <button 
                            onClick={handleAddAdmin}
                            disabled={loading}
                            className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl shadow-lg shadow-red-100 active:scale-95 transition-all text-sm mt-2"
                        >
                            {loading ? 'প্রসেসিং...' : 'এডমিন হিসেবে সেভ করুন'}
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest px-1">এডমিন তালিকা</h3>
                    <div className="space-y-3">
                        {admins.map(admin => (
                            <div key={admin.id} className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-600">
                                        <Mail size={18} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900 text-sm">{admin.email}</p>
                                        <p className="text-[10px] text-gray-400 font-bold uppercase">পাসওয়ার্ড: {admin.password}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleDeleteAdmin(admin.id!)}
                                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                        {admins.length === 0 && (
                            <div className="text-center py-8 text-gray-400 italic text-sm">কোনো সাব-এডমিন যোগ করা হয়নি</div>
                        )}
                    </div>
                </div>
            </div>
        )}
    </div>
  );
}

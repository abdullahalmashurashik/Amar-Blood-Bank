import React, { useState } from 'react';
import { addDoc, collection, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { PATIENT_PROBLEMS, LOCATIONS, UPAZILAS, UNIONS, MUKTAGACHA_DATA } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { BloodRequest } from '../types';
import { MapPin, Navigation } from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'];
const RELATIONS = ['নিজে', 'ভাই', 'বোন', 'ছেলে', 'মেয়ে', 'বাবা', 'মা', 'বন্ধু', 'আত্মীয়'];

const RequestForm: React.FC<{ onCreated: () => void, editData?: BloodRequest }> = ({ onCreated, editData }) => {
  const [loading, setLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [location, setLocation] = useState<{ lat: number, lng: number } | null>(editData?.location || null);
  const [formData, setFormData] = useState({
    isUrgent: editData?.isUrgent || false,
    patientName: editData?.patientName || '',
    contactName: editData?.contactName || '',
    problem: editData?.patientProblem || '',
    patientDivision: editData?.patientDivision || '',
    patientDistrict: editData?.patientDistrict || '',
    patientUpazila: editData?.patientUpazila || '',
    patientUnion: editData?.patientUnion || '',
    patientArea: editData?.patientArea || '',
    bloodGroup: editData?.bloodGroup || '',
    amount: editData?.amount?.toString() || '',
    hemoglobin: editData?.hemoglobin?.toString() || '',
    hospital: editData?.hospital || '',
    donationTime: editData?.donationTime || '',
    phone: editData?.contactPhone || '',
    relation: editData?.contactRelation || '',
    refName: editData?.referenceName || '',
    refFbId: editData?.referenceFbId || '',
    refPhone: editData?.referencePhone || ''
  });

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
        alert("আপনার ব্রাউজারে লোকেশন সুবিধা নেই।");
        return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            setIsLocating(false);
        },
        (err) => {
            console.error(err);
            alert("লোকেশন পাওয়া যায়নি। দয়া করে জিপিএস চালু করুন।");
            setIsLocating(false);
        },
        { enableHighAccuracy: true }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.problem || !formData.bloodGroup || !formData.relation || !formData.contactName) {
        alert('দয়া করে সব তথ্য পূরণ করুন');
        return;
    }
    setLoading(true);
    
    const data: Partial<BloodRequest> = {
        isUrgent: formData.isUrgent,
        patientName: formData.patientName,
        patientProblem: formData.problem,
        patientDivision: formData.patientDivision,
        patientDistrict: formData.patientDistrict,
        patientUpazila: formData.patientUpazila,
        patientUnion: formData.patientUnion,
        patientArea: formData.patientArea,
        bloodGroup: formData.bloodGroup,
        amount: parseInt(formData.amount) || 0,
        hemoglobin: parseFloat(formData.hemoglobin) || 0,
        hospital: formData.hospital,
        donationTime: formData.donationTime,
        contactName: formData.contactName,
        contactPhone: formData.phone,
        contactRelation: formData.relation,
        location: location || undefined,
        status: editData ? editData.status : 'Pending',
        referenceName: formData.refName,
        referenceFbId: formData.refFbId,
        referencePhone: formData.refPhone,
        requesterUid: auth.currentUser?.uid || '',
        updatedAt: serverTimestamp(),
        createdAt: editData?.createdAt || serverTimestamp()
    };
    
    const requestPath = 'requests';
    try {
        if (editData && editData.id) {
            await updateDoc(doc(db, requestPath, editData.id), data);
        } else {
            await addDoc(collection(db, requestPath), data);
            
            // Trigger automatic area-targeted FCM push notifications
            try {
                const fcmRes = await fetch('/api/notifications/send-request-alert', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        upazila: data.patientUpazila,
                        bloodGroup: data.bloodGroup,
                        patientName: data.patientName,
                        patientProblem: data.patientProblem,
                        hospital: data.hospital
                    })
                });
                const resData = await fcmRes.json();
                console.log("FCM alert dispatch result:", resData);
                if (resData.success && resData.notifiedCount > 0) {
                    alert(`নতুন রক্তের রিকোয়েস্ট তৈরি হয়েছে! আপনার এলাকার (${data.patientUpazila}) ${resData.notifiedCount} জন রক্তদাতাকে পুশ নোটিফিকেশন পাঠানো হয়েছে।`);
                }
            } catch (alertErr) {
                console.warn("FCM alert dispatch failed:", alertErr);
            }
        }
        setLoading(false);
        onCreated();
    } catch (error) {
        handleFirestoreError(error, editData ? OperationType.UPDATE : OperationType.CREATE, requestPath);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col gap-4">
        <h3 className="font-bold text-lg text-gray-800 px-1">{editData ? 'রিকোয়েস্ট এডিট করুন' : 'নতুন রক্ত রিকোয়েস্ট'}</h3>
        
        <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
                <input 
                    type="checkbox" 
                    id="urgent-toggle"
                    checked={formData.isUrgent}
                    onChange={e => setFormData({...formData, isUrgent: e.target.checked})}
                    className="w-5 h-5 accent-red-600 rounded"
                />
                <label htmlFor="urgent-toggle" className="text-sm font-bold text-gray-700 cursor-pointer">জরুরি রিকোয়েস্ট (Urgent)</label>
            </div>

            <button 
                type="button"
                onClick={handleGetLocation}
                disabled={isLocating}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black transition-all ${location ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600 active:scale-95'}`}
            >
                {isLocating ? (
                    <div className="w-3 h-3 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                ) : (
                    <Navigation size={12} className={location ? "fill-green-600" : ""} />
                )}
                {location ? 'লোকেশন সেট করা হয়েছে' : 'বর্তমান লোকেশন সেট করুন'}
            </button>
        </div>
        
        <div className="flex flex-col gap-4">
            {/* Group 1: Patient Name & Problem */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">রোগীর তথ্য</label>
                    <input 
                      value={formData.patientName}
                      onChange={e => setFormData({...formData, patientName: e.target.value})}
                      placeholder="রোগীর নাম" 
                      className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                      required 
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">সমস্যা</label>
                    <CustomSelect 
                        label="সমস্যা নির্বাচন করুন"
                        value={formData.problem}
                        options={PATIENT_PROBLEMS}
                        onChange={val => setFormData({...formData, problem: val})}
                        placeholder="রোগীর সমস্যা"
                    />
                </div>
            </div>

            {/* Patient Address: Hierarchical Selection */}
            <div className="bg-red-50/30 p-4 rounded-2xl border border-red-50 flex flex-col gap-3">
                <p className="text-[10px] font-black text-red-600 uppercase tracking-widest px-1">রোগীর ঠিকানা (ঐচ্ছিক)</p>
                
                <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">বিভাগ</label>
                        <CustomSelect 
                            label="বিভাগ"
                            value={formData.patientDivision}
                            options={Object.keys(LOCATIONS)}
                            onChange={val => setFormData({...formData, patientDivision: val, patientDistrict: '', patientUpazila: '', patientUnion: '', patientArea: ''})}
                            placeholder="বিভাগ"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">জেলা</label>
                        <CustomSelect 
                            label="জেলা"
                            value={formData.patientDistrict}
                            options={formData.patientDivision ? LOCATIONS[formData.patientDivision as keyof typeof LOCATIONS] : []}
                            onChange={val => setFormData({...formData, patientDistrict: val, patientUpazila: '', patientUnion: '', patientArea: ''})}
                            placeholder="জেলা"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">উপজেলা</label>
                        <CustomSelect 
                            label="উপজেলা"
                            value={formData.patientUpazila}
                            options={formData.patientDistrict ? UPAZILAS[formData.patientDistrict] || [] : []}
                            onChange={val => setFormData({...formData, patientUpazila: val, patientUnion: '', patientArea: ''})}
                            placeholder="উপজেলা"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">ইউনিয়ন/পৌরসভা</label>
                        <CustomSelect 
                            label="ইউনিয়ন"
                            value={formData.patientUnion}
                            options={formData.patientUpazila ? UNIONS[formData.patientUpazila] || [] : []}
                            onChange={val => setFormData({...formData, patientUnion: val, patientArea: ''})}
                            placeholder="ইউনিয়ন"
                        />
                    </div>
                </div>

                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">এলাকা</label>
                    {formData.patientUnion && MUKTAGACHA_DATA[formData.patientUnion as keyof typeof MUKTAGACHA_DATA] ? (
                        <CustomSelect 
                            label="এলাকা"
                            value={formData.patientArea}
                            options={MUKTAGACHA_DATA[formData.patientUnion as keyof typeof MUKTAGACHA_DATA]}
                            onChange={val => setFormData({...formData, patientArea: val})}
                            placeholder="এলাকা নির্বাচন করুন"
                        />
                    ) : (
                        <input 
                            value={formData.patientArea}
                            onChange={e => setFormData({...formData, patientArea: e.target.value})}
                            placeholder="এলাকার নাম লিখুন" 
                            className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                        />
                    )}
                </div>
            </div>

            {/* Group 2: Blood Group, Amount & Hemoglobin */}
            <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">গ্রুপ</label>
                    <CustomSelect 
                        label="রক্তের গ্রুপ"
                        value={formData.bloodGroup}
                        options={BLOOD_GROUPS}
                        onChange={val => setFormData({...formData, bloodGroup: val})}
                        placeholder="গ্রুপ"
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">পরিমাণ</label>
                    <input 
                        type="number" 
                        value={formData.amount}
                        onChange={e => setFormData({...formData, amount: e.target.value})}
                        placeholder="ব্যাগ" 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                        required min="1" max="10" 
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">হিমোগ্লোবিন</label>
                    <input 
                        type="number" 
                        step="0.1" 
                        value={formData.hemoglobin}
                        onChange={e => setFormData({...formData, hemoglobin: e.target.value})}
                        placeholder="HGB" 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                        required 
                    />
                </div>
            </div>

            {/* Group 3: Hospital */}
            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্ত গ্রহণ স্থাল</label>
                <input 
                    value={formData.hospital}
                    onChange={e => setFormData({...formData, hospital: e.target.value})}
                    placeholder="হাসপাতাল / ঠিকানা" 
                    className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                    required 
                />
            </div>

            {/* Group 4: Phone & Relation */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">যোগাযোগকারীর নাম</label>
                    <input 
                        value={formData.contactName}
                        onChange={e => setFormData({...formData, contactName: e.target.value})}
                        placeholder="আপনার নাম" 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                        required 
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">যোগাযোগের ফোন</label>
                    <input 
                        value={formData.phone}
                        onChange={e => setFormData({...formData, phone: e.target.value})}
                        placeholder="০১৭xxxxxxxx" 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full font-bold" 
                        required 
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">সম্পর্ক</label>
                    <CustomSelect 
                        label="সম্পর্ক নির্বাচন করুন"
                        value={formData.relation}
                        options={RELATIONS}
                        onChange={val => setFormData({...formData, relation: val})}
                        placeholder="পরিচয়"
                    />
                </div>
            </div>

            <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্তদানের সময়</label>
                <input 
                    type="datetime-local" 
                    value={formData.donationTime}
                    onChange={e => setFormData({...formData, donationTime: e.target.value})}
                    className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none w-full" 
                    required 
                />
            </div>

            <div className="h-px bg-gray-50 my-1"></div>
            <p className="text-[10px] font-bold text-gray-400 px-1 italic">রেফারেন্স তথ্য (ঐচ্ছিক)</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input value={formData.refName} onChange={e => setFormData({...formData, refName: e.target.value})} placeholder="রেফারেন্স নাম" className="p-2.5 border border-gray-100 bg-gray-50/50 rounded-xl text-sm focus:ring-1 focus:ring-gray-300 outline-none w-full" />
                <input value={formData.refFbId} onChange={e => setFormData({...formData, refFbId: e.target.value})} placeholder="ফেসবুক আইডি" className="p-2.5 border border-gray-100 bg-gray-50/50 rounded-xl text-sm focus:ring-1 focus:ring-gray-300 outline-none w-full" />
                <input value={formData.refPhone} onChange={e => setFormData({...formData, refPhone: e.target.value})} placeholder="রেফারেন্স ফোন" className="p-2.5 border border-gray-100 bg-gray-50/50 rounded-xl text-sm focus:ring-1 focus:ring-gray-300 outline-none w-full" />
            </div>
        </div>

        <button 
            type="submit" 
            disabled={loading} 
            className={`w-full bg-red-600 text-white p-3.5 rounded-2xl font-black shadow-lg shadow-red-100 mt-4 active:scale-95 transition-all ${loading ? 'opacity-50' : ''}`}
        >
            {loading ? 'প্রক্রিয়াধীন...' : (editData ? 'আপডেট করুন' : 'রিকোয়েস্ট জমা দিন')}
        </button>
    </form>
  );
}

export default RequestForm;

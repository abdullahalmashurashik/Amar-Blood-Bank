import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function DonorForm({ onCreated, onCancel }: { onCreated: () => void, onCancel: () => void }) {
    const [loading, setLoading] = useState(false);
    const [division, setDivision] = useState('');
    const [district, setDistrict] = useState('');
    const [upazila, setUpazila] = useState('');
    const [union, setUnion] = useState('');
    const [area, setArea] = useState('');
    const [bloodGroup, setBloodGroup] = useState('O+');
    const [lastDonationDate, setLastDonationDate] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        const form = e.target as HTMLFormElement;
        const name = (form.elements.namedItem('name') as HTMLInputElement).value;
        const phone = (form.elements.namedItem('phone') as HTMLInputElement).value;
        const facebookURL = (form.elements.namedItem('facebookURL') as HTMLInputElement).value;

        if (!name.trim()) { alert('নাম আবশ্যিক'); setLoading(false); return; }
        if (!phone.trim()) { alert('ফোন নম্বর আবশ্যিক'); setLoading(false); return; }
        if (!facebookURL.trim()) { alert('ফেসবুক প্রোফাইল লিংক আবশ্যিক'); setLoading(false); return; }
        if (!division) { alert('বিভাগ নির্বাচন করুন'); setLoading(false); return; }
        if (!district) { alert('জেলা নির্বাচন করুন'); setLoading(false); return; }
        if (!upazila) { alert('উপজেলা নির্বাচন করুন'); setLoading(false); return; }
        if (!union) { alert('ইউনিয়ন নির্বাচন করুন'); setLoading(false); return; }
        if (!area.trim()) { alert('এলাকা আবশ্যিক'); setLoading(false); return; }

        let locationType: 'city_corporation' | 'union' | undefined;
        if (upazila === "ময়মনসিংহ সদর" && union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        const data = {
            name: (form.elements.namedItem('name') as HTMLInputElement).value,
            phone: (form.elements.namedItem('phone') as HTMLInputElement).value,
            email: (form.elements.namedItem('email') as HTMLInputElement).value,
            facebookURL: (form.elements.namedItem('facebookURL') as HTMLInputElement).value,
            photoURL: (form.elements.namedItem('photoURL') as HTMLInputElement).value || null,
            bloodGroup: bloodGroup,
            division: division,
            district: district,
            upazila: upazila,
            union: union,
            locationType: locationType || null,
            area: area,
            lastDonationDate: lastDonationDate,
            uid: 'ext_' + Date.now().toString(),
            donationHistory: lastDonationDate ? [lastDonationDate] : [],
            isProfileComplete: true,
            createdAt: new Date().toISOString()
        };
        try {
            await addDoc(collection(db, 'donors'), data);
            onCreated();
        } catch (error) {
            console.error('Error adding donor:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border-2 border-emerald-100 shadow-xl flex flex-col gap-3">
            <div className="mb-1">
                <h3 className="font-bold text-emerald-600">নতুন রক্তদাতার তথ্য</h3>
            </div>
            
            <input name="name" placeholder="রক্তদাতার পুরো নাম *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
            <input name="phone" placeholder="ফোন নম্বর *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
            <input name="email" type="email" placeholder="ইমেইল অ্যাড্রেস (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
            <input name="facebookURL" placeholder="ফেসবুক প্রোফাইল লিংক *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
            <input name="photoURL" placeholder="প্রোফাইল ছবির লিংক (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">বিভাগ <span className="text-red-500">*</span></label>
                    <CustomSelect 
                        label="বিভাগ"
                        value={division}
                        options={Object.keys(LOCATIONS)}
                        onChange={val => {setDivision(val); setDistrict(''); setUpazila('');}}
                        placeholder="বিভাগ"
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">জেলা <span className="text-red-500">*</span></label>
                    <CustomSelect 
                        label="জেলা"
                        value={district}
                        options={division ? LOCATIONS[division as keyof typeof LOCATIONS] : []}
                        onChange={val => {setDistrict(val); setUpazila('');}}
                        placeholder="জেলা"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">উপজেলা <span className="text-red-500">*</span></label>
                    <CustomSelect 
                        label="উপজেলা"
                        value={upazila}
                        options={district ? (UPAZILAS[district] || []) : []}
                        onChange={val => {setUpazila(val); setUnion(''); setArea('');}}
                        placeholder="উপজেলা"
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">ইউনিয়ন/পৌরসভা <span className="text-red-500">*</span></label>
                    {upazila && UNIONS[upazila] ? (
                        <CustomSelect 
                            label="ইউনিয়ন/এলাকা"
                            value={union}
                            options={UNIONS[upazila]}
                            onChange={val => {setUnion(val); setArea('');}}
                            placeholder="ইউনিয়ন নির্বাচন করুন"
                        />
                    ) : (
                        <input 
                            value={union}
                            onChange={e => setUnion(e.target.value)}
                            placeholder="ইউনিয়ন" 
                            className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" 
                        />
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">এলাকা/গ্রাম <span className="text-red-500">*</span></label>
                    {upazila === "মুক্তাগাছা" && union && MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] ? (
                        <CustomSelect 
                            label="এলাকা"
                            value={area}
                            options={MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA]}
                            onChange={val => setArea(val)}
                            placeholder="এলাকা"
                        />
                    ) : (
                        <input 
                            value={area}
                            onChange={e => setArea(e.target.value)}
                            placeholder="এলাকা/গ্রাম" 
                            className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" 
                        />
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 ml-1">রক্তের গ্রুপ</label>
                <CustomSelect 
                    label="রক্তের গ্রুপ"
                    value={bloodGroup}
                    options={BLOOD_GROUPS}
                    onChange={val => setBloodGroup(val)}
                    placeholder="রক্তের গ্রুপ"
                />
            </div>

            <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 ml-1">সর্বশেষ রক্তদানের তারিখ (ঐচ্ছিক)</label>
                <input 
                    type="date" 
                    value={lastDonationDate}
                    onChange={(e) => setLastDonationDate(e.target.value)}
                    className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" 
                />
            </div>

            <div className="flex flex-col gap-1 mt-2">
                <button 
                    type="submit" 
                    disabled={loading}
                    className={`w-full ${loading ? 'bg-emerald-400' : 'bg-emerald-600'} text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-emerald-50 transition-all active:scale-[0.98]`}
                >
                    {loading ? 'যোগ হচ্ছে...' : 'রক্তদাতা যুক্ত করুন'}
                </button>
                <button 
                    type="button" 
                    onClick={onCancel} 
                    className="w-full py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                >
                    বাতিল করুন
                </button>
            </div>
        </form>
    );
}

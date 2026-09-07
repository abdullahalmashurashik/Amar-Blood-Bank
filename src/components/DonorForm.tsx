import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { Contact } from 'lucide-react';
import { selectMultipleContacts } from '@/src/utils/contactPicker';
import ContactPickerModal, { PhoneContact } from '@/src/components/ContactPickerModal';
import { AnimatePresence } from 'motion/react';
import { isBengaliName } from '@/src/utils/profile';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function DonorForm({ onCreated, onCancel }: { onCreated: () => void, onCancel: () => void }) {
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [secondaryPhone, setSecondaryPhone] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [imo, setImo] = useState('');
    const [facebookURL, setFacebookURL] = useState('');
    const [photoURL, setPhotoURL] = useState('');
    const [division, setDivision] = useState('');
    const [district, setDistrict] = useState('');
    const [upazila, setUpazila] = useState('');
    const [union, setUnion] = useState('');
    const [area, setArea] = useState('');
    const [bloodGroup, setBloodGroup] = useState('O+');
    const [donationCount, setDonationCount] = useState(0);
    const [lastDonationDate, setLastDonationDate] = useState('');

    const [pickedContacts, setPickedContacts] = useState<PhoneContact[]>([]);
    const [showContactPicker, setShowContactPicker] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        if (!name.trim()) { alert('নাম আবশ্যিক'); setLoading(false); return; }
        if (!isBengaliName(name.trim())) { alert('অনুগ্রহ করে রক্তদাতার নাম শুধুমাত্র বাংলায় লিখুন'); setLoading(false); return; }
        if (!phone.trim()) { alert('ফোন নম্বর আবশ্যিক'); setLoading(false); return; }
        if (!facebookURL.trim()) { alert('ফেসবুক প্রোফাইল লিংক আবশ্যিক'); setLoading(false); return; }
        if (!division) { alert('বিভাগ নির্বাচন করুন'); setLoading(false); return; }
        if (!district) { alert('জেলা নির্বাচন করুন'); setLoading(false); return; }
        if (!upazila) { alert('উপজেলা নির্বাচন করুন'); setLoading(false); return; }
        if (!union) { alert('ইউনিয়ন নির্বাচন করুন'); setLoading(false); return; }
        if (!area.trim()) { alert('এলাকা আবশ্যিক'); setLoading(false); return; }

        let locationType: 'city_corporation' | 'union' | undefined;
        if (upazila === "ময়মনসিংহ সদর" && union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        const data = {
            name: name,
            phone: phone,
            secondaryPhone: secondaryPhone || null,
            whatsapp: whatsapp || null,
            imo: imo || null,
            email: email,
            facebookURL: facebookURL,
            photoURL: photoURL || null,
            bloodGroup: bloodGroup,
            division: division,
            district: district,
            upazila: upazila,
            union: union,
            locationType: locationType || null,
            area: area,
            donationCount: donationCount,
            lastDonationDate: lastDonationDate,
            uid: 'ext_' + Date.now().toString(),
            donationHistory: lastDonationDate ? [lastDonationDate] : [],
            isProfileComplete: true,
            createdAt: new Date().toISOString()
        };
        const donorPath = 'donors';
        try {
            await addDoc(collection(db, donorPath), data);
            onCreated();
        } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, donorPath);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border-2 border-emerald-100 shadow-xl flex flex-col gap-3">
            <div className="flex flex-col gap-2 mb-1">
                <h3 className="font-bold text-emerald-600">নতুন রক্তদাতার তথ্য</h3>
                <button 
                    type="button"
                    onClick={async () => {
                        const contacts = await selectMultipleContacts();
                        if (contacts && contacts.length > 0) {
                            if (contacts.length === 1) {
                                setName(contacts[0].name);
                                setPhone(contacts[0].phone);
                                if (contacts[0].icon) setPhotoURL(contacts[0].icon);
                            } else {
                                setPickedContacts(contacts);
                                setShowContactPicker(true);
                            }
                        }
                    }}
                    className="w-fit text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1.5 transition-all hover:bg-emerald-100"
                >
                    <Contact size={12} /> ফোন বুক থেকে তথ্য নিন
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input name="name" value={name} onChange={e => setName(e.target.value)} placeholder="রক্তদাতার পুরো নাম *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
                <input name="phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="ফোন নম্বর *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input name="email" value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="ইমেইল অ্যাড্রেস (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
                <input name="secondaryPhone" value={secondaryPhone} onChange={e => setSecondaryPhone(e.target.value)} placeholder="বিকল্প ফোন নম্বর (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input name="whatsapp" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="হোয়াটসঅ্যাপ নম্বর (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
                <input name="imo" value={imo} onChange={e => setImo(e.target.value)} placeholder="ইমু নম্বর (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                <input name="facebookURL" value={facebookURL} onChange={e => setFacebookURL(e.target.value)} placeholder="ফেসবুক প্রোফাইল লিংক *" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" required />
            </div>

            <input name="photoURL" value={photoURL} onChange={e => setPhotoURL(e.target.value)} placeholder="প্রোফাইল ছবির লিংক (ঐচ্ছিক)" className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" />
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">বিভাগ <span className="text-red-500">*</span></label>
                    <CustomSelect 
                        label="বিভাগ"
                        value={division}
                        options={Object.keys(LOCATIONS)}
                        onChange={val => {setDivision(val); setDistrict(''); setUpazila(''); setUnion(''); setArea('');}}
                        placeholder="বিভাগ"
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">জেলা <span className="text-red-500">*</span></label>
                    <CustomSelect 
                        label="জেলা"
                        value={district}
                        options={division ? LOCATIONS[division as keyof typeof LOCATIONS] : []}
                        onChange={val => {setDistrict(val); setUpazila(''); setUnion(''); setArea('');}}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">রক্তদানের সংখ্যা</label>
                    <input 
                        type="number" 
                        min="0"
                        value={donationCount}
                        onChange={(e) => setDonationCount(parseInt(e.target.value) || 0)}
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" 
                        placeholder="কতবার রক্ত দিয়েছেন?" 
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 ml-1">সর্বশেষ রক্তদান (ঐচ্ছিক)</label>
                    <input 
                        type="date" 
                        value={lastDonationDate}
                        onChange={(e) => setLastDonationDate(e.target.value)}
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none" 
                    />
                </div>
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

            <AnimatePresence>
                {showContactPicker && (
                    <ContactPickerModal 
                        contacts={pickedContacts}
                        onClose={() => setShowContactPicker(false)}
                        onSelect={(contact) => {
                            setName(contact.name);
                            setPhone(contact.phone);
                            if (contact.icon) setPhotoURL(contact.icon);
                            setShowContactPicker(false);
                        }}
                    />
                )}
            </AnimatePresence>
        </form>
    );
}

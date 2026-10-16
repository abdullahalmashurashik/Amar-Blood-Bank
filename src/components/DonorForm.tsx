import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { Contact, ChevronRight, ChevronLeft, Check, X } from 'lucide-react';
import { selectMultipleContacts } from '@/src/utils/contactPicker';
import ContactPickerModal, { PhoneContact } from '@/src/components/ContactPickerModal';
import { AnimatePresence } from 'motion/react';
import { isBengaliName } from '@/src/utils/profile';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function DonorForm({ onCreated, onCancel }: { onCreated: () => void, onCancel: () => void }) {
    const [step, setStep] = useState(1);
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

    const handleNext = () => {
        if (step === 1) {
            if (!name.trim()) { alert('নাম আবশ্যিক'); return; }
            if (!isBengaliName(name.trim())) { alert('অনুগ্রহ করে রক্তদাতার নাম শুধুমাত্র বাংলায় লিখুন'); return; }
            if (!phone.trim()) { alert('ফোন নম্বর আবশ্যিক'); return; }
            if (!facebookURL.trim()) { alert('ফেসবুক প্রোফাইল লিংক আবশ্যিক'); return; }
        } else if (step === 2) {
            if (!division) { alert('বিভাগ নির্বাচন করুন'); return; }
            if (!district) { alert('জেলা নির্বাচন করুন'); return; }
            if (!upazila) { alert('উপজেলা নির্বাচন করুন'); return; }
            if (!union) { alert('ইউনিয়ন নির্বাচন করুন'); return; }
            if (!area.trim()) { alert('এলাকা আবশ্যিক'); return; }
        }
        setStep(prev => prev + 1);
    };

    const handlePrev = () => {
        setStep(prev => Math.max(1, prev - 1));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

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
        <div className="bg-white p-4 sm:p-6 rounded-3xl border-2 border-emerald-100 shadow-2xl flex flex-col gap-4 w-full max-w-lg mx-auto max-h-[85vh] overflow-hidden">
            {/* Header & Close */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black text-sm">
                        {step}
                    </div>
                    <div>
                        <h3 className="font-black text-emerald-800 text-sm sm:text-base">নতুন রক্তদাতা যুক্ত করুন</h3>
                        <p className="text-[10px] font-bold text-gray-400">
                            {step === 1 && "ধাপ ১/৩: ব্যক্তিগত ও যোগাযোগের তথ্য"}
                            {step === 2 && "ধাপ ২/৩: ঠিকানা নির্বাচন"}
                            {step === 3 && "ধাপ ৩/৩: রক্তের গ্রুপ ও রক্তদান"}
                        </p>
                    </div>
                </div>
                {onCancel && (
                    <button 
                        type="button" 
                        onClick={onCancel}
                        className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center transition-all"
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div 
                    className="bg-emerald-600 h-full transition-all duration-300" 
                    style={{ width: `${(step / 3) * 100}%` }}
                />
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-3 overflow-y-auto pr-1 flex-grow">
                {step === 1 && (
                    <div className="flex flex-col gap-3 animate-in fade-in duration-200">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-gray-500">তথ্য পূরণ করুন</span>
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
                                className="text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1.5 transition-all hover:bg-emerald-100"
                            >
                                <Contact size={12} /> ফোন বুক থেকে নিন
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                            <div>
                                <label className="text-[10px] font-bold text-gray-400 ml-1">রক্তদাতার পুরো নাম (বাংলায়) *</label>
                                <input 
                                    value={name} 
                                    onChange={e => setName(e.target.value)} 
                                    placeholder="যেমন: মোহাম্মদ আব্দুল্লাহ" 
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    required 
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-gray-400 ml-1">ফোন নম্বর *</label>
                                <input 
                                    value={phone} 
                                    onChange={e => setPhone(e.target.value)} 
                                    placeholder="যেমন: 01700000000" 
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    required 
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-gray-400 ml-1">ফেসবুক প্রোফাইল লিংক *</label>
                                <input 
                                    value={facebookURL} 
                                    onChange={e => setFacebookURL(e.target.value)} 
                                    placeholder="https://facebook.com/..." 
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    required 
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 ml-1">বিকল্প ফোন (ঐচ্ছিক)</label>
                                    <input 
                                        value={secondaryPhone} 
                                        onChange={e => setSecondaryPhone(e.target.value)} 
                                        placeholder="বিকল্প নম্বর" 
                                        className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 ml-1">ইমেইল (ঐচ্ছিক)</label>
                                    <input 
                                        type="email"
                                        value={email} 
                                        onChange={e => setEmail(e.target.value)} 
                                        placeholder="email@example.com" 
                                        className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 ml-1">হোয়াটসঅ্যাপ (ঐচ্ছিক)</label>
                                    <input 
                                        value={whatsapp} 
                                        onChange={e => setWhatsapp(e.target.value)} 
                                        placeholder="নম্বর" 
                                        className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-400 ml-1">ইমু (ঐচ্ছিক)</label>
                                    <input 
                                        value={imo} 
                                        onChange={e => setImo(e.target.value)} 
                                        placeholder="নম্বর" 
                                        className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="flex flex-col gap-3 animate-in fade-in duration-200">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">বিভাগ <span className="text-red-500">*</span></label>
                            <CustomSelect 
                                label="বিভাগ"
                                value={division}
                                options={Object.keys(LOCATIONS)}
                                onChange={val => {setDivision(val); setDistrict(''); setUpazila(''); setUnion(''); setArea('');}}
                                placeholder="বিভাগ নির্বাচন করুন"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">জেলা <span className="text-red-500">*</span></label>
                            <CustomSelect 
                                label="জেলা"
                                value={district}
                                options={division ? LOCATIONS[division as keyof typeof LOCATIONS] : []}
                                onChange={val => {setDistrict(val); setUpazila(''); setUnion(''); setArea('');}}
                                placeholder="জেলা নির্বাচন করুন"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">উপজেলা <span className="text-red-500">*</span></label>
                            <CustomSelect 
                                label="উপজেলা"
                                value={upazila}
                                options={district ? (UPAZILAS[district] || []) : []}
                                onChange={val => {setUpazila(val); setUnion(''); setArea('');}}
                                placeholder="উপজেলা নির্বাচন করুন"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">ইউনিয়ন/পৌরসভা <span className="text-red-500">*</span></label>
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
                                    placeholder="ইউনিয়ন লিখুন" 
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                />
                            )}
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">এলাকা/গ্রাম <span className="text-red-500">*</span></label>
                            {upazila === "মুক্তাগাছা" && union && MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] ? (
                                <CustomSelect 
                                    label="এলাকা"
                                    value={area}
                                    options={MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA]}
                                    onChange={val => setArea(val)}
                                    placeholder="এলাকা নির্বাচন করুন"
                                />
                            ) : (
                                <input 
                                    value={area}
                                    onChange={e => setArea(e.target.value)}
                                    placeholder="এলাকা/গ্রাম লিখুন" 
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                />
                            )}
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="flex flex-col gap-3 animate-in fade-in duration-200">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1">রক্তের গ্রুপ *</label>
                            <CustomSelect 
                                label="রক্তের গ্রুপ"
                                value={bloodGroup}
                                options={BLOOD_GROUPS}
                                onChange={val => setBloodGroup(val)}
                                placeholder="রক্তের গ্রুপ"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 ml-1">রক্তদানের সংখ্যা</label>
                                <input 
                                    type="number" 
                                    min="0"
                                    value={donationCount}
                                    onChange={(e) => setDonationCount(parseInt(e.target.value) || 0)}
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                    placeholder="কতবার?" 
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 ml-1">সর্বশেষ রক্তদান (তারিখ)</label>
                                <input 
                                    type="date" 
                                    value={lastDonationDate}
                                    onChange={(e) => setLastDonationDate(e.target.value)}
                                    className="w-full p-2.5 border border-gray-200 rounded-xl text-sm font-bold focus:ring-1 focus:ring-emerald-500 outline-none" 
                                />
                            </div>
                        </div>

                        <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-100 flex items-start gap-2 mt-2">
                            <Check className="text-emerald-600 mt-0.5 flex-shrink-0" size={16} />
                            <p className="text-[11px] font-bold text-emerald-800 leading-relaxed">
                                সমস্ত তথ্য সঠিকভাবে পূরণ করা হয়েছে। এখন নিচে "তথ্য সংরক্ষণ করুন" বোতামে ক্লিক করুন।
                            </p>
                        </div>
                    </div>
                )}

                {/* Footer Buttons inside scroll area or sticky */}
                <div className="flex items-center justify-between gap-2 pt-3 mt-auto border-t border-gray-100">
                    {step > 1 ? (
                        <button 
                            type="button" 
                            onClick={handlePrev}
                            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold text-xs flex items-center gap-1 hover:bg-gray-50 transition-all"
                        >
                            <ChevronLeft size={14} /> পূর্ববর্তী
                        </button>
                    ) : (
                        <button 
                            type="button" 
                            onClick={onCancel}
                            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 font-bold text-xs hover:bg-gray-50 transition-all"
                        >
                            বাতিল
                        </button>
                    )}

                    {step < 3 ? (
                        <button 
                            type="button" 
                            onClick={handleNext}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center gap-1 shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all"
                        >
                            পরবর্তী <ChevronRight size={14} />
                        </button>
                    ) : (
                        <button 
                            type="submit" 
                            disabled={loading}
                            className={`px-6 py-2.5 rounded-xl ${loading ? 'bg-emerald-400' : 'bg-emerald-600'} text-white font-black text-xs shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all`}
                        >
                            {loading ? 'সংরক্ষণ হচ্ছে...' : 'তথ্য সংরক্ষণ করুন'}
                        </button>
                    )}
                </div>
            </form>

            {/* Contact Picker Modal */}
            <AnimatePresence>
                {showContactPicker && (
                    <ContactPickerModal 
                        contacts={pickedContacts}
                        onSelect={(contact) => {
                            setName(contact.name);
                            setPhone(contact.phone);
                            if (contact.icon) setPhotoURL(contact.icon);
                            setShowContactPicker(false);
                        }}
                        onClose={() => setShowContactPicker(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

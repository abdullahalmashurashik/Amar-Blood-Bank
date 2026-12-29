import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Edit3, Send, CheckCircle2, AlertCircle, Shield, User, Phone, MapPin } from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { Donor } from '@/src/types';
import { LOCATIONS, UPAZILAS, UNIONS, MUKTAGACHA_DATA } from '@/src/constants';

interface SuggestCorrectionModalProps {
  donor: Donor;
  currentUser: any;
  onClose: () => void;
}

export default function SuggestCorrectionModal({
  donor,
  currentUser,
  onClose
}: SuggestCorrectionModalProps) {
  const [name, setName] = useState(donor.name || '');
  const [phone, setPhone] = useState(donor.phone || '');
  const [bloodGroup, setBloodGroup] = useState(donor.bloodGroup || 'A+');
  const [division, setDivision] = useState(donor.division || '');
  const [district, setDistrict] = useState(donor.district || '');
  const [upazila, setUpazila] = useState(donor.upazila || '');
  const [union, setUnion] = useState(donor.union || '');
  const [area, setArea] = useState(donor.area || '');
  const [facebookURL, setFacebookURL] = useState(donor.facebookURL || '');
  const [whatsapp, setWhatsapp] = useState(donor.whatsapp || '');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      alert('সঠিক তথ্য সংশোধনের কারণ বা নোট প্রদান করুন');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'correction_suggestions'), {
        targetDonorUid: donor.uid,
        targetDonorName: donor.name,
        suggestedByUid: currentUser?.uid || 'anonymous',
        suggestedByName: currentUser?.displayName || currentUser?.email || 'ব্যবহারকারী',
        suggestedByEmail: currentUser?.email || '',
        suggestedData: {
          name,
          phone,
          bloodGroup,
          division,
          district,
          upazila,
          union,
          area,
          facebookURL,
          whatsapp
        },
        originalData: {
          name: donor.name || '',
          phone: donor.phone || '',
          bloodGroup: donor.bloodGroup || '',
          division: donor.division || '',
          district: donor.district || '',
          upazila: donor.upazila || '',
          union: donor.union || '',
          area: donor.area || '',
          facebookURL: donor.facebookURL || '',
          whatsapp: donor.whatsapp || ''
        },
        reason: reason.trim(),
        status: 'pending',
        createdAt: serverTimestamp()
      });

      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      console.error('Error submitting correction suggestion:', err);
      alert('তথ্য সাবমিট করতে সমস্যা হয়েছে: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[120] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-[32px] p-5 sm:p-8 max-w-lg w-full shadow-2xl border border-gray-100 flex flex-col max-h-[90vh] overflow-y-auto box-border"
      >
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <Edit3 size={20} />
            </div>
            <div>
              <h3 className="font-black text-gray-900 text-sm sm:text-base">তথ্য সংশোধনের প্রস্তাব দিন</h3>
              <p className="text-[11px] font-bold text-gray-400">এডমিন যাচাই করে প্রোফাইল আপডেট করবেন</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {success ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center animate-bounce">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="font-black text-gray-900 text-lg">প্রস্তাব সফলভাবে জমা হয়েছে!</h4>
            <p className="text-xs text-gray-500 max-w-xs">
              এডমিন প্যানেলে আপনার সংশোধনের প্রস্তাব পাঠানো হয়েছে। যাচাই শেষে এটি গ্রহণ করা হবে।
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 w-full">
            <div className="bg-amber-50 border border-amber-200/80 p-3.5 rounded-2xl flex items-start gap-2.5">
              <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] font-bold text-amber-800 leading-relaxed">
                আপনি <strong>{donor.name}</strong> এর প্রোফাইল সংশোধনের জন্য সঠিক তথ্য নিচে আপডেট করে সাবমিট করুন।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">রক্তদাতার নাম</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">রক্তের গ্রুপ</label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  {bloodGroups.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">ফোন নম্বর</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">হোয়াটসঅ্যাপ নম্বর</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  placeholder="হোয়াটসঅ্যাপ নম্বর"
                />
              </div>

              {/* Division Dropdown */}
              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">বিভাগ</label>
                <select
                  value={division}
                  onChange={(e) => {
                    setDivision(e.target.value);
                    setDistrict('');
                    setUpazila('');
                    setUnion('');
                    setArea('');
                  }}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  <option value="">বিভাগ নির্বাচন করুন</option>
                  {Object.keys(LOCATIONS).map((div) => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>

              {/* District Dropdown */}
              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">জেলা</label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    setUpazila('');
                    setUnion('');
                    setArea('');
                  }}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  <option value="">জেলা নির্বাচন করুন</option>
                  {division && LOCATIONS[division as keyof typeof LOCATIONS]?.map((dist) => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              </div>

              {/* Upazila Dropdown */}
              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">উপজেলা</label>
                <select
                  value={upazila}
                  onChange={(e) => {
                    setUpazila(e.target.value);
                    setUnion('');
                    setArea('');
                  }}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  <option value="">উপজেলা নির্বাচন করুন</option>
                  {district && UPAZILAS[district]?.map((upa) => (
                    <option key={upa} value={upa}>{upa}</option>
                  ))}
                </select>
              </div>

              {/* Union Dropdown or Custom Input */}
              <div>
                <label className="block text-xs font-black text-gray-700 mb-1">ইউনিয়ন / এলাকা</label>
                {upazila && UNIONS[upazila] ? (
                  <select
                    value={union}
                    onChange={(e) => {
                      setUnion(e.target.value);
                      setArea('');
                    }}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  >
                    <option value="">ইউনিয়ন নির্বাচন করুন</option>
                    {UNIONS[upazila].map((uni) => (
                      <option key={uni} value={uni}>{uni}</option>
                    ))}
                    <option value="other">অন্যান্য (নিজে লিখুন)</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={union}
                    onChange={(e) => setUnion(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                    placeholder="ইউনিয়ন বা এলাকা লিখুন"
                  />
                )}
                {upazila && UNIONS[upazila] && union === 'other' && (
                  <input
                    type="text"
                    onChange={(e) => setUnion(e.target.value)}
                    className="w-full mt-2 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                    placeholder="আপনার ইউনিয়ন নাম লিখুন"
                  />
                )}
              </div>

              {/* Area / Village Dropdown or Custom Input */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-black text-gray-700 mb-1">এলাকা / গ্রাম / পাড়া (অথবা নিজে লিখুন)</label>
                {upazila === "মুক্তাগাছা" && union && MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] ? (
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  >
                    <option value="">এলাকা নির্বাচন করুন</option>
                    {MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA].map((ar) => (
                      <option key={ar} value={ar}>{ar}</option>
                    ))}
                    <option value="other">অন্যান্য (নিজে লিখুন)</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                    placeholder="এলাকা বা গ্রাম লিখুন"
                  />
                )}
                {upazila === "মুক্তাগাছা" && union && MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] && area === 'other' && (
                  <input
                    type="text"
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full mt-2 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                    placeholder="আপনার এলাকার নাম লিখুন"
                  />
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-black text-gray-700 mb-1">ফেসবুক আইডি লিংক</label>
                <input
                  type="text"
                  value={facebookURL}
                  onChange={(e) => setFacebookURL(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  placeholder="https://facebook.com/..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-gray-700 mb-1">সংশোধনের কারণ বা নোট (আবশ্যক) *</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="যেমন: এই ইউজারের ফোন নম্বরটি ভুল ছিল, সঠিক নম্বরটি দেওয়া হলো..."
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 h-20 resize-none box-border"
                required
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-black transition-all"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl text-xs font-black shadow-lg shadow-red-200 transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>সাবমিট হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>প্রস্তাব পাঠান</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}

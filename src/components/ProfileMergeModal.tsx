import React, { useState } from 'react';
import { Donor, Claim } from '@/src/types';
import { X, Save, ArrowLeft, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ProfileMergeModalProps {
  claim: Claim;
  donors: Donor[];
  onClose: () => void;
  onMerge: (selections: Record<string, 'old' | 'new'>) => Promise<void>;
  onReject?: () => Promise<void>;
  loading: boolean;
}

export default function ProfileMergeModal({ claim, donors, onClose, onMerge, onReject, loading }: ProfileMergeModalProps) {
  const oldDonor = donors.find(d => d.uid === claim.oldDonorId);
  const newUser = donors.find(d => d.uid === claim.newUserUid);
  
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [selections, setSelections] = useState<Record<string, 'old' | 'new'>>({
    photoURL: newUser?.photoURL ? 'new' : 'old',
    name: newUser?.name ? 'new' : 'old',
    phone: newUser?.phone ? 'new' : 'old',
    email: newUser?.email ? 'new' : 'old',
    bloodGroup: newUser?.bloodGroup ? 'new' : 'old',
    division: newUser?.division ? 'new' : 'old',
    district: newUser?.district ? 'new' : 'old',
    upazila: newUser?.upazila ? 'new' : 'old',
    union: newUser?.union ? 'new' : 'old',
    area: newUser?.area ? 'new' : 'old',
    facebookURL: newUser?.facebookURL ? 'new' : 'old',
  });

  if (!oldDonor || !newUser) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-white p-8 rounded-[32px] max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Info className="text-red-500" size={32} />
          </div>
          <h3 className="text-xl font-black text-gray-900 mb-2">ডাটা পাওয়া যায়নি</h3>
          <p className="text-sm text-gray-500 font-bold mb-6">উভয় প্রোফাইল ডাটা পাওয়া যাচ্ছে না। সম্ভবত কোনো একটি ডিলিট করা হয়েছে।</p>
          <button onClick={onClose} className="w-full py-4 bg-gray-100 rounded-2xl font-black text-gray-600 active:scale-95 transition-all">ফিরে যান</button>
        </div>
      </div>
    );
  }

  const comparisonFields = [
    { label: 'নাম', key: 'name' },
    { label: 'ফোন নম্বর', key: 'phone' },
    { label: 'ইমেইল', key: 'email' },
    { label: 'রক্তের গ্রুপ', key: 'bloodGroup' },
    { label: 'বিভাগ', key: 'division' },
    { label: 'জেলা', key: 'district' },
    { label: 'উপজেলা', key: 'upazila' },
    { label: 'ইউনিয়ন', key: 'union' },
    { label: 'এলাকা', key: 'area' },
    { label: 'ফেসবুক লিংক', key: 'facebookURL' },
  ];

  const handleMergeClick = () => {
    setShowConfirmation(true);
  };

  const handleFinalConfirm = async () => {
    await onMerge(selections);
    setShowConfirmation(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl relative flex flex-col my-auto"
      >
        {/* Header */}
        <div className="p-6 border-b border-gray-50 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-gray-900">প্রোফাইল মার্জ ও ক্লেইম</h2>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">তথ্য যাচাই করুন ও কোন তথ্যটি রাখবেন তা সিলেক্ট করুন</p>
          </div>
          <button 
            onClick={onClose}
            className="p-3 bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-2xl transition-all"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-8">
          {/* Photos Comparison */}
          <div className="grid grid-cols-2 gap-4">
            <div className={`p-4 rounded-3xl border transition-all ${selections.photoURL === 'old' ? 'bg-red-50/50 border-red-200' : 'bg-gray-50/30 border-gray-100'}`}>
              <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-4 text-center">পুরাতন প্রোফাইল</p>
              <div className="w-24 h-24 rounded-full border-4 border-white shadow-xl overflow-hidden mx-auto mb-3">
                <img src={oldDonor.photoURL || 'https://via.placeholder.com/150'} className="w-full h-full object-cover" />
              </div>
              <button 
                onClick={() => setSelections({...selections, photoURL: 'old'})}
                className={`w-full py-2 rounded-xl text-[10px] font-black transition-all ${selections.photoURL === 'old' ? 'bg-red-600 text-white' : 'bg-white text-red-500 border border-red-100'}`}
              >
                এই ছবি রাখুন
              </button>
            </div>

            <div className={`p-4 rounded-3xl border transition-all ${selections.photoURL === 'new' ? 'bg-emerald-50/50 border-emerald-200' : 'bg-gray-50/30 border-gray-100'}`}>
              <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-4 text-center">নতুন ইউজার</p>
              <div className="w-24 h-24 rounded-full border-4 border-white shadow-xl overflow-hidden mx-auto mb-3">
                <img src={newUser.photoURL || 'https://via.placeholder.com/150'} className="w-full h-full object-cover" />
              </div>
              <button 
                onClick={() => setSelections({...selections, photoURL: 'new'})}
                className={`w-full py-2 rounded-xl text-[10px] font-black transition-all ${selections.photoURL === 'new' ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-500 border border-emerald-100'}`}
              >
                এই ছবি রাখুন
              </button>
            </div>
          </div>

          {/* Fields Comparison */}
          <div className="space-y-3">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-center py-2 border-y border-gray-50">তথ্যসমূহ যাচাই ও সিলেকশন</p>
            {comparisonFields.map(field => (
              <div key={field.key} className="grid grid-cols-2 gap-3 items-center">
                <button 
                  onClick={() => setSelections({...selections, [field.key]: 'old'})}
                  className={`p-3 rounded-2xl border text-left transition-all ${selections[field.key] === 'old' ? 'bg-red-50 border-red-200 ring-2 ring-red-100/50' : 'border-gray-50 bg-gray-50/30'}`}
                >
                  <p className="text-[8px] font-black text-red-300 uppercase mb-0.5">{field.label}</p>
                  <p className="text-[11px] font-bold text-gray-700 truncate">{(oldDonor as any)[field.key] || 'N/A'}</p>
                </button>
                <button 
                  onClick={() => setSelections({...selections, [field.key]: 'new'})}
                  className={`p-3 rounded-2xl border text-left transition-all ${selections[field.key] === 'new' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-100/50' : 'border-gray-50 bg-gray-50/30'}`}
                >
                  <p className="text-[8px] font-black text-emerald-300 uppercase mb-0.5">{field.label}</p>
                  <p className="text-[11px] font-bold text-gray-700 truncate">{(newUser as any)[field.key] || 'N/A'}</p>
                </button>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 mt-2">
            <button 
              onClick={handleMergeClick}
              disabled={loading}
              className="flex-1 bg-red-600 text-white py-4 rounded-2xl font-black text-sm shadow-xl shadow-red-100 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'প্রসেসিং হচ্ছে...' : <><Save size={18}/> সিলেকশন অনুযায়ী মার্জ করুন</>}
            </button>
            {onReject && (
              <button 
                type="button"
                onClick={async () => {
                  if (confirm('আপনি কি এই ক্লেইম রিকোয়েস্টটি বাতিল ও ডিলিট করে দিতে চান?')) {
                    await onReject();
                  }
                }}
                disabled={loading}
                className="px-5 bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 py-4 rounded-2xl font-black text-xs active:scale-95 transition-all disabled:opacity-50"
              >
                বাতিল / ডিলিট
              </button>
            )}
          </div>
        </div>

        {/* Confirmation Overlay */}
        <AnimatePresence>
          {showConfirmation && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-white/95 backdrop-blur-md rounded-[40px] flex items-center justify-center p-8 text-center"
            >
              <div className="max-w-xs flex flex-col items-center">
                <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-6">
                  <Info className="text-red-500" size={40} />
                </div>
                <h3 className="text-2xl font-black text-gray-900 mb-3">আপনি কি নিশ্চিত?</h3>
                <p className="text-sm text-gray-500 font-bold mb-4 leading-relaxed">
                  মার্জ করার পর পুরাতন প্রোফাইলটি চিরতরে ডিলিট হয়ে যাবে এবং সকল তথ্য নতুন ইউজারের একাউন্টে যুক্ত হবে। এই একশনটি আর পরিবর্তন করা যাবে না।
                </p>
                <div className="bg-red-50/50 p-4 rounded-2xl mb-8 w-full text-left text-xs font-bold text-gray-600 space-y-2 border border-red-100">
                  <p className="border-b border-red-100 pb-2 text-red-600 font-black">সারসংক্ষেপ:</p>
                  <p>• <span className="text-gray-400">নাম:</span> {selections.name === 'new' ? newUser.name : oldDonor.name}</p>
                  <p>• <span className="text-gray-400">ফোন:</span> {selections.phone === 'new' ? newUser.phone : oldDonor.phone}</p>
                  <p>• <span className="text-gray-400">রক্তের গ্রুপ:</span> {selections.bloodGroup === 'new' ? newUser.bloodGroup : oldDonor.bloodGroup}</p>
                </div>
                <div className="w-full space-y-3">
                  <button 
                    onClick={handleFinalConfirm}
                    disabled={loading}
                    className="w-full py-4 bg-red-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-red-100 active:scale-95 transition-all"
                  >
                    হ্যাঁ, নিশ্চিত করছি
                  </button>
                  <button 
                    onClick={() => setShowConfirmation(false)}
                    className="w-full py-4 bg-gray-100 text-gray-500 rounded-2xl font-black text-sm active:scale-95 transition-all"
                  >
                    না, ফিরে যাই
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

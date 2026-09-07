import React, { useState } from 'react';
import { Donor, Admin } from '@/src/types';
import { X, Save, ArrowRight, AlertTriangle, Search } from 'lucide-react';
import { doc, updateDoc, deleteDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { motion, AnimatePresence } from 'motion/react';

interface AdminAccountMergeModalProps {
  donors: Donor[];
  onClose: () => void;
  onComplete: () => void;
  currentAdmin: Admin;
}

export default function AdminAccountMergeModal({ donors, onClose, onComplete, currentAdmin }: AdminAccountMergeModalProps) {
  const [sourceDonorId, setSourceDonorId] = useState<string>('');
  const [targetDonorId, setTargetDonorId] = useState<string>('');
  const [searchSource, setSearchSource] = useState('');
  const [searchTarget, setSearchTarget] = useState('');
  const [loading, setLoading] = useState(false);
  const [selections, setSelections] = useState<Record<string, 'source' | 'target'>>({});
  const [showConfirmation, setShowConfirmation] = useState(false);

  const sourceDonor = donors.find(d => d.uid === sourceDonorId);
  const targetDonor = donors.find(d => d.uid === targetDonorId);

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

  const handleSelectDonors = (sId: string, tId: string) => {
    setSourceDonorId(sId);
    setTargetDonorId(tId);
    const s = donors.find(d => d.uid === sId);
    const t = donors.find(d => d.uid === tId);
    if (s && t) {
      const initial: Record<string, 'source' | 'target'> = {
        photoURL: t.photoURL ? 'target' : 'source',
      };
      comparisonFields.forEach(f => {
        initial[f.key] = (t as any)[f.key] ? 'target' : 'source';
      });
      setSelections(initial);
    }
  };

  const handleExecuteMerge = async () => {
    if (!sourceDonor || !targetDonor) return;
    setLoading(true);
    try {
      const mergedHistory = [...(sourceDonor.donationHistory || []), ...(targetDonor.donationHistory || [])]
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort();

      const finalData: any = {
        donationHistory: mergedHistory,
        donationCount: Math.max(sourceDonor.donationCount || 0, targetDonor.donationCount || 0, mergedHistory.length),
        isProfileComplete: true,
        lastDonationDate: mergedHistory[mergedHistory.length - 1] || targetDonor.lastDonationDate || sourceDonor.lastDonationDate || null,
        isVerified: true,
      };

      Object.entries(selections).forEach(([field, side]) => {
        const val = side === 'source' ? (sourceDonor as any)[field] : (targetDonor as any)[field];
        if (val !== undefined && val !== null) {
          finalData[field] = val;
        }
      });

      const cleanedData = Object.fromEntries(
        Object.entries(finalData).filter(([_, v]) => v !== undefined)
      );

      await updateDoc(doc(db, 'donors', targetDonorId), cleanedData);

      await addDoc(collection(db, 'merge_logs'), {
        timestamp: serverTimestamp(),
        adminName: currentAdmin.name || currentAdmin.email,
        adminEmail: currentAdmin.email,
        oldDonorName: sourceDonor.name,
        newUserName: targetDonor.name,
        oldDonorId: sourceDonorId,
        newUserUid: targetDonorId,
        details: selections,
        type: 'admin_manual_merge'
      });

      await deleteDoc(doc(db, 'donors', sourceDonorId));

      alert('সফলভাবে দুটি অ্যাকাউন্ট মার্জ করা হয়েছে!');
      onComplete();
      onClose();
    } catch (e: any) {
      alert('মার্জ করতে ব্যর্থ: ' + (e.message || 'Error'));
    } finally {
      setLoading(false);
      setShowConfirmation(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-3xl rounded-[40px] shadow-2xl relative flex flex-col my-auto max-h-[90vh]"
      >
        <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-xl font-black text-gray-900">এডমিন অ্যাকাউন্ট মার্জ প্যানেল</h2>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">যেকোনো দুটি আলাদা রক্তদাতার অ্যাকাউন্ট একীভূত করুন</p>
          </div>
          <button onClick={onClose} className="p-3 bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-2xl transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-6">
          {!sourceDonorId || !targetDonorId ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-3 bg-red-50/40 p-4 rounded-3xl border border-red-100">
                <h3 className="font-black text-xs text-red-600 uppercase">১. সোর্স অ্যাকাউন্ট (যা মুছে যাবে ও মার্জ হবে)</h3>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="সোর্স রক্তদাতা খুঁজুন..."
                    value={searchSource}
                    onChange={e => setSearchSource(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-red-200 rounded-xl text-xs outline-none"
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {donors.filter(d => d.uid !== targetDonorId && (d.name?.toLowerCase().includes(searchSource.toLowerCase()) || d.phone?.includes(searchSource))).map(d => (
                    <div 
                      key={d.uid}
                      onClick={() => {
                        const newS = d.uid;
                        if (targetDonorId) {
                          handleSelectDonors(newS, targetDonorId);
                        } else {
                          setSourceDonorId(newS);
                        }
                      }}
                      className={`p-3 rounded-2xl border bg-white cursor-pointer transition-all flex items-center justify-between ${sourceDonorId === d.uid ? 'border-red-500 ring-2 ring-red-100' : 'border-gray-100 hover:border-red-200'}`}
                    >
                      <div>
                        <p className="font-bold text-gray-900 text-xs">{d.name || 'নাম নেই'}</p>
                        <p className="text-[10px] text-gray-400">{d.phone || 'ফোন নেই'} • {d.bloodGroup || 'গ্রুপ নেই'}</p>
                      </div>
                      <span className="text-[10px] bg-red-100 text-red-700 font-black px-2 py-1 rounded-lg">সিলেক্ট</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 bg-emerald-50/40 p-4 rounded-3xl border border-emerald-100">
                <h3 className="font-black text-xs text-emerald-600 uppercase">২. টার্গেট অ্যাকাউন্ট (যা প্রধান হিসেবে থাকবে)</h3>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="টার্গেট রক্তদাতা খুঁজুন..."
                    value={searchTarget}
                    onChange={e => setSearchTarget(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-emerald-200 rounded-xl text-xs outline-none"
                  />
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {donors.filter(d => d.uid !== sourceDonorId && (d.name?.toLowerCase().includes(searchTarget.toLowerCase()) || d.phone?.includes(searchTarget))).map(d => (
                    <div 
                      key={d.uid}
                      onClick={() => {
                        const newT = d.uid;
                        if (sourceDonorId) {
                          handleSelectDonors(sourceDonorId, newT);
                        } else {
                          setTargetDonorId(newT);
                        }
                      }}
                      className={`p-3 rounded-2xl border bg-white cursor-pointer transition-all flex items-center justify-between ${targetDonorId === d.uid ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-gray-100 hover:border-emerald-200'}`}
                    >
                      <div>
                        <p className="font-bold text-gray-900 text-xs">{d.name || 'নাম নেই'}</p>
                        <p className="text-[10px] text-gray-400">{d.phone || 'ফোন নেই'} • {d.bloodGroup || 'গ্রুপ নেই'}</p>
                      </div>
                      <span className="text-[10px] bg-emerald-100 text-emerald-700 font-black px-2 py-1 rounded-lg">সিলেক্ট</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between bg-gray-50 p-4 rounded-2xl">
                <div>
                  <p className="text-xs font-bold text-gray-500">মার্জ মোড সচল:</p>
                  <p className="text-sm font-black text-gray-900">{sourceDonor?.name} ➔ {targetDonor?.name}</p>
                </div>
                <button 
                  onClick={() => { setSourceDonorId(''); setTargetDonorId(''); }}
                  className="text-xs text-red-600 font-bold bg-white px-3 py-1.5 rounded-xl border border-red-100"
                >
                  রক্তদাতা পরিবর্তন করুন
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-center py-2 border-y border-gray-50">তথ্যসমূহ যাচাই ও সিলেকশন</p>
                {comparisonFields.map(field => (
                  <div key={field.key} className="grid grid-cols-2 gap-3 items-center">
                    <button 
                      onClick={() => setSelections({...selections, [field.key]: 'source'})}
                      className={`p-3 rounded-2xl border text-left transition-all ${selections[field.key] === 'source' ? 'bg-red-50 border-red-200 ring-2 ring-red-100' : 'border-gray-50 bg-gray-50/30'}`}
                    >
                      <p className="text-[8px] font-black text-red-400 uppercase mb-0.5">{field.label} (সোর্স)</p>
                      <p className="text-[11px] font-bold text-gray-700 truncate">{(sourceDonor as any)[field.key] || 'N/A'}</p>
                    </button>
                    <button 
                      onClick={() => setSelections({...selections, [field.key]: 'target'})}
                      className={`p-3 rounded-2xl border text-left transition-all ${selections[field.key] === 'target' ? 'bg-emerald-50 border-emerald-200 ring-2 ring-emerald-100' : 'border-gray-50 bg-gray-50/30'}`}
                    >
                      <p className="text-[8px] font-black text-emerald-400 uppercase mb-0.5">{field.label} (টার্গেট)</p>
                      <p className="text-[11px] font-bold text-gray-700 truncate">{(targetDonor as any)[field.key] || 'N/A'}</p>
                    </button>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => setShowConfirmation(true)}
                disabled={loading}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-black text-sm shadow-lg shadow-red-100 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <Save size={18} /> সিলেকশন অনুযায়ী মার্জ নিশ্চিত করুন
              </button>
            </div>
          )}
        </div>

        <AnimatePresence>
          {showConfirmation && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-white/95 backdrop-blur-md rounded-[40px] flex items-center justify-center p-8 text-center"
            >
              <div className="max-w-xs flex flex-col items-center">
                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
                  <AlertTriangle className="text-red-500" size={32} />
                </div>
                <h3 className="text-xl font-black text-gray-900 mb-2">মার্জ নিশ্চিতকরণ</h3>
                <p className="text-xs text-gray-500 font-bold mb-6">
                  সোর্স অ্যাকাউন্টটি চিরতরে মুছে ফেলা হবে এবং এর রক্তদানের হিস্ট্রি টার্গেট অ্যাকাউন্টে যুক্ত হবে।
                </p>
                <div className="w-full space-y-3">
                  <button 
                    onClick={handleExecuteMerge}
                    disabled={loading}
                    className="w-full py-3.5 bg-red-600 text-white rounded-2xl font-black text-xs shadow-lg shadow-red-100 active:scale-95 transition-all"
                  >
                    {loading ? 'প্রসেসিং হচ্ছে...' : 'হ্যাঁ, মার্জ করুন'}
                  </button>
                  <button 
                    onClick={() => setShowConfirmation(false)}
                    className="w-full py-3.5 bg-gray-100 text-gray-600 rounded-2xl font-black text-xs active:scale-95 transition-all"
                  >
                    ফিরে যান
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

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Droplet, Users, History, Eye, Search, PlusCircle, ShieldCheck, 
  PhoneCall, Share2, HeartPulse, Check, Phone, X, AlertTriangle, Building2 
} from 'lucide-react';

const AnimatedCounter: React.FC<{ value: number; duration?: number }> = ({ value, duration = 1200 }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp: number | null = null;
    const endValue = value;

    if (endValue <= 0) {
      setCount(0);
      return;
    }

    let animationFrameId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = timestamp - startTimestamp;
      const progressRatio = Math.min(progress / duration, 1);
      
      const easeOutQuad = (t: number) => t * (2 - t);
      const currentCount = Math.floor(easeOutQuad(progressRatio) * endValue);
      
      setCount(currentCount);

      if (progress < duration) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setCount(endValue);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [value, duration]);

  const toBengali = (num: number): string => {
    const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return num.toString().split('').map(digit => {
      const parsed = parseInt(digit, 10);
      return isNaN(parsed) ? digit : bengaliNumbers[parsed];
    }).join('');
  };

  return <>{toBengali(count)}</>;
};

import { Donor } from '@/src/types';
import BloodStockCard from './BloodStockCard';

interface HomeViewProps {
  donorCount: number;
  requestCount: number;
  visitorCount: number;
  donors?: Donor[];
  onSelectGroup?: (group: string) => void;
  onViewList: () => void;
  onViewRequests: () => void;
  onAddDonor: () => void;
  onAddRequest: () => void;
  onOpenHealthTips?: () => void;
  onViewOrganizations?: () => void;
}

const HomeView: React.FC<HomeViewProps> = ({ 
  donorCount, 
  requestCount, 
  visitorCount,
  donors = [],
  onSelectGroup,
  onViewList, 
  onViewRequests,
  onAddDonor,
  onAddRequest,
  onOpenHealthTips,
  onViewOrganizations
}) => {
  const [showCopiedToast, setShowCopiedToast] = useState(false);
  const [showHotlineModal, setShowHotlineModal] = useState(false);

  const handleShareApp = async () => {
    const shareData = {
      title: 'মুক্তাগাছা ব্লাড ব্যাংক (Muktagacha Blood Bank)',
      text: 'জরুরি রক্তের প্রয়োজনে রক্তদাতা খুঁজুন অথবা নিজে রক্তদাতা হিসেবে যুক্ত হোন।',
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // User dismissed share dialog
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setShowCopiedToast(true);
        setTimeout(() => setShowCopiedToast(false), 2500);
      } catch {
        // Clipboard fallback
      }
    }
  };

  const handleOpenHealthTips = () => {
    if (onOpenHealthTips) {
      onOpenHealthTips();
    } else if ((window as any).toggleHealthTips) {
      (window as any).toggleHealthTips();
    }
  };

  return (
    <div className="flex flex-col gap-6 relative">
      {/* Toast Notification for Copied Link */}
      {showCopiedToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] bg-gray-900/95 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold backdrop-blur-md animate-in fade-in slide-in-from-top-2">
          <Check size={16} className="text-emerald-400" />
          <span>অ্যাপের লিংক কপি করা হয়েছে! বন্ধুদের সাথে শেয়ার করুন।</span>
        </div>
      )}

      {/* Emergency Hotline Modal */}
      {showHotlineModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-[32px] p-6 max-w-sm w-full shadow-2xl border border-gray-100 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <PhoneCall size={20} />
                </div>
                <div>
                  <h4 className="font-black text-gray-900 text-sm">জরুরি হটলাইন নম্বর</h4>
                  <p className="text-[10px] font-bold text-gray-400">২৪ ঘণ্টা সরকারি জরুরি সেবা</p>
                </div>
              </div>
              <button 
                onClick={() => setShowHotlineModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2.5">
              <a 
                href="tel:16263"
                className="flex items-center justify-between p-3.5 bg-emerald-50/70 hover:bg-emerald-100/70 rounded-2xl border border-emerald-100 transition-all group"
              >
                <div>
                  <p className="font-black text-emerald-900 text-xs">১৬২৬৩ - স্বাস্থ্য বাতায়ন</p>
                  <p className="text-[10px] text-emerald-700 font-medium">বিনামূল্যে চিকিৎসকের জরুরি পরামর্শ ও রক্ত সহায়তা</p>
                </div>
                <span className="p-2 bg-emerald-600 text-white rounded-xl shadow-xs group-hover:scale-105 transition-transform">
                  <Phone size={14} />
                </span>
              </a>

              <a 
                href="tel:999"
                className="flex items-center justify-between p-3.5 bg-red-50/70 hover:bg-red-100/70 rounded-2xl border border-red-100 transition-all group"
              >
                <div>
                  <p className="font-black text-red-900 text-xs">৯৯৯ - জাতীয় জরুরি সেবা</p>
                  <p className="text-[10px] text-red-700 font-medium">অ্যাম্বুলেন্স, ফায়ার সার্ভিস ও পুলিশি সহায়তা</p>
                </div>
                <span className="p-2 bg-red-600 text-white rounded-xl shadow-xs group-hover:scale-105 transition-transform">
                  <Phone size={14} />
                </span>
              </a>
            </div>

            <button
              onClick={() => setShowHotlineModal(false)}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-black transition-all"
            >
              বন্ধ করুন
            </button>
          </motion.div>
        </div>
      )}

      {/* Quick Actions Horizontal Scrollable Bar */}
      <div className="pt-1">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            কুইক অ্যাকশন (Quick Actions)
          </span>
        </div>
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-hide px-0.5">
          {/* 1. Request Blood */}
          <button
            onClick={onAddRequest}
            className="flex items-center gap-2.5 bg-white hover:bg-red-50/60 border border-gray-100 hover:border-red-200 text-gray-800 rounded-2xl px-4 py-2.5 shadow-xs shrink-0 active:scale-95 transition-all group"
          >
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
              <PlusCircle size={19} strokeWidth={2.5} />
            </div>
            <div className="text-left">
              <span className="block text-xs font-black text-gray-900 group-hover:text-red-600 transition-colors">রক্তের রিকোয়েস্ট</span>
              <span className="block text-[9px] font-bold text-gray-400">Request Blood</span>
            </div>
          </button>

          {/* 2. Call Hotline */}
          <button
            onClick={() => setShowHotlineModal(true)}
            className="flex items-center gap-2.5 bg-white hover:bg-emerald-50/60 border border-gray-100 hover:border-emerald-200 text-gray-800 rounded-2xl px-4 py-2.5 shadow-xs shrink-0 active:scale-95 transition-all group"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
              <PhoneCall size={19} strokeWidth={2.5} />
            </div>
            <div className="text-left">
              <span className="block text-xs font-black text-gray-900 group-hover:text-emerald-700 transition-colors">হটলাইন কল</span>
              <span className="block text-[9px] font-bold text-gray-400">Call Hotline</span>
            </div>
          </button>

          {/* 3. Share App */}
          <button
            onClick={handleShareApp}
            className="flex items-center gap-2.5 bg-white hover:bg-blue-50/60 border border-gray-100 hover:border-blue-200 text-gray-800 rounded-2xl px-4 py-2.5 shadow-xs shrink-0 active:scale-95 transition-all group"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
              <Share2 size={19} strokeWidth={2.5} />
            </div>
            <div className="text-left">
              <span className="block text-xs font-black text-gray-900 group-hover:text-blue-700 transition-colors">অ্যাপ শেয়ার</span>
              <span className="block text-[9px] font-bold text-gray-400">Share App</span>
            </div>
          </button>

          {/* 4. Health Tips */}
          <button
            onClick={handleOpenHealthTips}
            className="flex items-center gap-2.5 bg-white hover:bg-rose-50/60 border border-gray-100 hover:border-rose-200 text-gray-800 rounded-2xl px-4 py-2.5 shadow-xs shrink-0 active:scale-95 transition-all group"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
              <HeartPulse size={19} strokeWidth={2.5} />
            </div>
            <div className="text-left">
              <span className="block text-xs font-black text-gray-900 group-hover:text-rose-700 transition-colors">স্বাস্থ্য টিপস</span>
              <span className="block text-[9px] font-bold text-gray-400">Health Tips</span>
            </div>
          </button>

          {/* 5. Volunteer Organizations */}
          {onViewOrganizations && (
            <button
              onClick={onViewOrganizations}
              className="flex items-center gap-2.5 bg-white hover:bg-teal-50/60 border border-gray-100 hover:border-teal-200 text-gray-800 rounded-2xl px-4 py-2.5 shadow-xs shrink-0 active:scale-95 transition-all group"
            >
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
                <Building2 size={19} strokeWidth={2.5} />
              </div>
              <div className="text-left">
                <span className="block text-xs font-black text-gray-900 group-hover:text-teal-700 transition-colors">সংগঠনসমূহ</span>
                <span className="block text-[9px] font-bold text-gray-400">Organizations</span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Hero Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-red-600 p-8 rounded-[36px] shadow-2xl shadow-red-100 relative overflow-hidden text-white mt-1"
      >
        <div className="relative z-10 flex flex-col gap-4">
          <div className="space-y-1">
            <h1 className="text-[20px] font-black leading-tight truncate">রক্ত দিন, জীবন বাঁচান</h1>
            <p className="text-[10px] font-bold text-red-50 opacity-90 leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
              এসো স্বেচ্ছায় করি রক্তদান, ফুটুক হাসি, বাঁচুক প্রাণ।
            </p>
          </div>
          <div className="flex gap-3 mt-2 w-full">
            <button 
              onClick={onAddDonor}
              className="flex-1 bg-white text-red-600 font-black py-3.5 rounded-2xl shadow-xl shadow-red-900/10 active:scale-95 transition-all text-sm"
            >
              রক্তদাতা হোন
            </button>
            <button 
              onClick={onAddRequest}
              className="flex-1 bg-red-500/40 border border-white/25 text-white font-black py-3.5 rounded-2xl active:scale-95 transition-all text-sm"
            >
              রক্তের রিকোয়েস্ট করুন
            </button>
          </div>
        </div>
        {/* Lightweight decorative elements (no GPU blur filter) */}
        <div className="absolute top-[-40px] right-[-40px] w-44 h-44 bg-white/10 rounded-full pointer-events-none"></div>
        <div className="absolute bottom-[-60px] left-[-60px] w-56 h-56 bg-red-800/25 rounded-full pointer-events-none"></div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-3">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-white  p-3 rounded-[20px] border border-gray-100  shadow-sm flex flex-col items-center text-center gap-1"
        >
          <div className="text-gray-400 "><Users size={20} /></div>
          <div>
            <p className="text-[9px] font-black text-gray-500  uppercase tracking-widest">মোট রক্তদাতা</p>
            <p className="text-lg font-black text-gray-900 "><AnimatedCounter value={donorCount} /></p>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-white  p-3 rounded-[20px] border border-gray-100  shadow-sm flex flex-col items-center text-center gap-1"
        >
          <div className="text-emerald-500 "><History size={20} /></div>
          <div>
            <p className="text-[9px] font-black text-gray-500  uppercase tracking-widest">রক্তের রিকোয়েস্ট</p>
            <p className="text-lg font-black text-gray-900 "><AnimatedCounter value={requestCount} /></p>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-white  p-3 rounded-[20px] border border-gray-100  shadow-sm flex flex-col items-center text-center gap-1"
        >
          <div className="text-blue-500 "><Eye size={20} /></div>
          <div>
            <p className="text-[9px] font-black text-gray-500  uppercase tracking-widest">বার ভিজিট করা হয়েছে</p>
            <p className="text-lg font-black text-gray-900 "><AnimatedCounter value={visitorCount} /></p>
          </div>
        </motion.div>
      </div>

      {/* Blood Stock Status Card */}
      <BloodStockCard donors={donors} onSelectGroup={onSelectGroup} />

      {/* Quick Access List */}
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-black text-gray-400  uppercase tracking-widest px-2">দ্রুত অ্যাক্সেস</h2>
        <button 
          onClick={onViewList}
          className="w-full bg-white  p-4 rounded-2xl border border-gray-100  flex items-center justify-between group active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="bg-red-50  p-2.5 rounded-xl group-hover:bg-red-600 :bg-red-600 group-hover:text-white transition-colors ">
              <Search size={20} />
            </div>
            <span className="font-bold text-gray-700 ">রক্তদাতা খুঁজুন</span>
          </div>
          <span className="text-gray-300 ">→</span>
        </button>

        <button 
          onClick={onViewRequests}
          className="w-full bg-white  p-4 rounded-2xl border border-gray-100  flex items-center justify-between group active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="bg-emerald-50  p-2.5 rounded-xl group-hover:bg-emerald-600 :bg-emerald-600 group-hover:text-white transition-colors ">
              <History size={20} />
            </div>
            <span className="font-bold text-gray-700 ">জরুরি রক্তের রিকোয়েস্ট</span>
          </div>
          <span className="text-gray-300 ">→</span>
        </button>

        {onViewOrganizations && (
          <button 
            onClick={onViewOrganizations}
            className="w-full bg-white  p-4 rounded-2xl border border-gray-100  flex items-center justify-between group active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="bg-teal-50 text-teal-600 p-2.5 rounded-xl group-hover:bg-teal-600 group-hover:text-white transition-colors">
                <Building2 size={20} />
              </div>
              <div className="text-left">
                <span className="block font-bold text-gray-700">মুক্তাগাছা স্বেচ্ছাসেবী সংগঠন</span>
                <span className="block text-[10px] font-bold text-gray-400">স্বেচ্ছাসেবী সংগঠনগুলোর তালিকা ও নিবন্ধন</span>
              </div>
            </div>
            <span className="text-gray-300 ">→</span>
          </button>
        )}
      </div>

    </div>
  );
};

export default HomeView;

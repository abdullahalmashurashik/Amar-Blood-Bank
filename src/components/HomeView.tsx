import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Droplet, Users, History, Eye, Search, PlusCircle, ShieldCheck } from 'lucide-react';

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
  onAddRequest
}) => {
  return (
    <div className="flex flex-col gap-6">
      {/* Hero Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-red-600 p-8 rounded-[36px] shadow-2xl shadow-red-100 relative overflow-hidden text-white mt-2"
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
              className="flex-1 bg-red-500/30 backdrop-blur-md border border-white/20 text-white font-black py-3.5 rounded-2xl active:scale-95 transition-all text-sm"
            >
              রক্তের রিকোয়েস্ট করুন
            </button>
          </div>
        </div>
        {/* Decorative elements */}
        <div className="absolute top-[-30px] right-[-30px] w-48 h-48 bg-red-500 rounded-full blur-3xl opacity-40"></div>
        <div className="absolute bottom-[-50px] left-[-50px] w-64 h-64 bg-red-700 rounded-full blur-3xl opacity-40"></div>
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
      </div>

    </div>
  );
};

export default HomeView;

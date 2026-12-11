import React from 'react';
import { Donor } from '@/src/types';
import { Droplet, Heart, CheckCircle2, Clock, Calendar, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

interface MyDonationDashboardProps {
  profile: Donor | null;
  className?: string;
  onLogDonationClick?: () => void;
}

const toBanglaNumber = (num: number | string): string => {
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, d => banglaDigits[parseInt(d, 10)]);
};

export default function MyDonationDashboard({
  profile,
  className = '',
  onLogDonationClick
}: MyDonationDashboardProps) {
  // Aggregate all donation dates
  const dates = React.useMemo(() => {
    const list = Array.isArray(profile?.donationHistory)
      ? [...profile.donationHistory.filter(Boolean)]
      : [];
    if (profile?.lastDonationDate && !list.includes(profile.lastDonationDate)) {
      list.push(profile.lastDonationDate);
    }
    return list;
  }, [profile?.donationHistory, profile?.lastDonationDate]);

  const totalDonations = profile?.donationCount || dates.length;
  const livesSaved = totalDonations * 3;

  // Find latest donation date
  const latestDonation = React.useMemo(() => {
    if (dates.length === 0) return null;
    const sorted = dates
      .map(dStr => new Date(dStr.split('T')[0]))
      .filter(d => !isNaN(d.getTime()))
      .sort((a, b) => b.getTime() - a.getTime());
    return sorted[0] || null;
  }, [dates]);

  // Eligibility calculation (90 days interval)
  const RECOVERY_DAYS = 90;
  const now = new Date();

  const { isEligible, remainingDays, elapsedDays, progressPct, nextEligibleDate } = React.useMemo(() => {
    if (!latestDonation) {
      return {
        isEligible: true,
        remainingDays: 0,
        elapsedDays: 0,
        progressPct: 100,
        nextEligibleDate: null
      };
    }

    const nextDate = new Date(latestDonation.getTime() + RECOVERY_DAYS * 24 * 60 * 60 * 1000);
    const diffMs = nextDate.getTime() - now.getTime();
    const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const daysPast = Math.floor((now.getTime() - latestDonation.getTime()) / (1000 * 60 * 60 * 24));

    if (daysLeft <= 0) {
      return {
        isEligible: true,
        remainingDays: 0,
        elapsedDays: daysPast,
        progressPct: 100,
        nextEligibleDate: nextDate
      };
    }

    const pct = Math.min(99, Math.max(5, Math.round((daysPast / RECOVERY_DAYS) * 100)));
    return {
      isEligible: false,
      remainingDays: daysLeft,
      elapsedDays: daysPast,
      progressPct: pct,
      nextEligibleDate: nextDate
    };
  }, [latestDonation]);

  // Radial Progress Bar Geometry
  const radius = 54;
  const circumference = 2 * Math.PI * radius; // ~339.29
  const strokeDashoffset = circumference - (progressPct / 100) * circumference;

  return (
    <div className={`bg-white border border-gray-150 rounded-[32px] p-5 sm:p-6 shadow-xs relative overflow-hidden ${className}`}>
      {/* Decorative ambient background */}
      <div className={`absolute top-0 right-0 w-48 h-48 blur-3xl -mr-20 -mt-20 rounded-full opacity-60 ${
        isEligible ? 'bg-emerald-400/20' : 'bg-red-400/15'
      }`} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 text-white p-2.5 rounded-2xl shadow-md shadow-red-200">
            <Heart size={20} className="fill-white" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-gray-900 leading-tight flex items-center gap-2">
              আমার রক্তদান ড্যাশবোর্ড
              <span className="text-[10px] bg-red-50 text-red-600 px-2.5 py-0.5 rounded-full font-bold border border-red-100">
                My Donation Dashboard
              </span>
            </h3>
            <p className="text-[11px] text-gray-500 font-bold mt-0.5">
              মোট রক্তদান ও পরবর্তী রক্তদানের সময়সীমা পর্যবেক্ষণ
            </p>
          </div>
        </div>

        {/* Status Pill */}
        <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black self-start sm:self-auto border ${
          isEligible 
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
            : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}>
          <span className={`w-2 h-2 rounded-full ${isEligible ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
          <span>{isEligible ? 'রক্তদানে প্রস্তুত' : 'বিশ্রামকালীন সময়'}</span>
        </div>
      </div>

      {/* Core Dashboard: Radial Progress + Stat Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
        {/* Left Column: Radial Progress Visualization */}
        <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-gray-50/80 rounded-3xl border border-gray-100">
          <div className="relative w-40 h-40 flex items-center justify-center">
            {/* SVG Radial Progress Circle */}
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 130 130">
              <defs>
                <linearGradient id="eligibleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
                <linearGradient id="restingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
              </defs>

              {/* Background Track Ring */}
              <circle
                cx="65"
                cy="65"
                r={radius}
                className="text-gray-200"
                strokeWidth="11"
                stroke="currentColor"
                fill="transparent"
              />

              {/* Foreground Animated Progress Ring */}
              <motion.circle
                cx="65"
                cy="65"
                r={radius}
                strokeWidth="11"
                strokeLinecap="round"
                stroke={isEligible ? 'url(#eligibleGradient)' : 'url(#restingGradient)'}
                fill="transparent"
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
                style={{
                  strokeDasharray: circumference,
                }}
              />
            </svg>

            {/* Inner Center Display */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-3">
              {isEligible ? (
                <>
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-1">
                    <CheckCircle2 size={18} strokeWidth={2.5} />
                  </div>
                  <span className="text-xl font-black text-emerald-700 leading-none">১০০%</span>
                  <span className="text-[10px] font-black text-emerald-800 uppercase tracking-tighter mt-1">
                    প্রস্তুত!
                  </span>
                </>
              ) : (
                <>
                  <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-0.5">
                    <Clock size={14} strokeWidth={2.5} />
                  </div>
                  <span className="text-2xl font-black text-gray-900 leading-none">
                    {toBanglaNumber(remainingDays)}
                  </span>
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-tight mt-0.5">
                    দিন বাকি
                  </span>
                  <span className="text-[9px] font-bold text-amber-600 mt-0.5">
                    {toBanglaNumber(progressPct)}% সম্পন্ন
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="text-center mt-3">
            <p className="text-xs font-black text-gray-800">
              {isEligible
                ? 'আপনি এখন রক্তদান করতে পারবেন'
                : 'পরবর্তী রক্তদানের প্রস্তুতি চলছে'}
            </p>
            <p className="text-[10px] font-bold text-gray-400 mt-0.5">
              {isEligible
                ? 'রক্তদানের সর্বনিম্ন ব্যবধান ৯০ দিন সম্পূর্ণ'
                : `৯০ দিনের মধ্যে ${toBanglaNumber(elapsedDays)} দিন পূর্ণ হয়েছে`}
            </p>
          </div>
        </div>

        {/* Right Column: Statistics Grid */}
        <div className="md:col-span-7 flex flex-col justify-between gap-3">
          <div className="grid grid-cols-2 gap-3">
            {/* Total Donations */}
            <div className="bg-red-50/70 border border-red-100 p-4 rounded-2xl flex flex-col">
              <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1.5">
                <Droplet size={14} className="text-red-500" /> মোট রক্তদান
              </span>
              <span className="text-2xl font-black text-red-600 mt-1">
                {toBanglaNumber(totalDonations)} <span className="text-xs font-bold text-gray-500">বার</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium mt-1">
                সম্মানজনক দাতার অবদান
              </span>
            </div>

            {/* Estimated Lives Saved */}
            <div className="bg-emerald-50/70 border border-emerald-100 p-4 rounded-2xl flex flex-col">
              <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1.5">
                <Sparkles size={14} className="text-emerald-500" /> জীবন বাঁচিয়েছেন
              </span>
              <span className="text-2xl font-black text-emerald-700 mt-1">
                ~{toBanglaNumber(livesSaved)} <span className="text-xs font-bold text-gray-500">জন</span>
              </span>
              <span className="text-[10px] text-gray-400 font-medium mt-1">
                ১ ব্যাগ রক্ত = ৩ জনের জীবন
              </span>
            </div>

            {/* Last Donation Date */}
            <div className="bg-gray-50 border border-gray-100 p-3.5 rounded-2xl flex flex-col">
              <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1">
                <Calendar size={12} /> সর্বশেষ রক্তদান
              </span>
              <span className="text-xs font-black text-gray-800 mt-1 truncate">
                {latestDonation
                  ? latestDonation.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'এখনো রেকর্ড নেই'}
              </span>
            </div>

            {/* Next Eligible Date */}
            <div className={`p-3.5 rounded-2xl border flex flex-col ${
              isEligible ? 'bg-emerald-50/40 border-emerald-100' : 'bg-amber-50/40 border-amber-100'
            }`}>
              <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1">
                <Clock size={12} /> পরবর্তী সম্ভাব্য তারিখ
              </span>
              <span className={`text-xs font-black mt-1 truncate ${isEligible ? 'text-emerald-700' : 'text-amber-800'}`}>
                {isEligible
                  ? 'এখনই রক্তদান সম্ভব'
                  : nextEligibleDate
                  ? nextEligibleDate.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'নির্ধারিত নয়'}
              </span>
            </div>
          </div>

          {/* Quick Notice Banner */}
          <div className="p-3 bg-gray-50/80 rounded-2xl border border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} className="text-red-500 shrink-0" />
              <span className="text-[11px] font-bold leading-tight">
                {isEligible
                  ? 'কাছের কোনো জরুরি প্রয়োজনে রক্তদান করতে প্রস্তুত থাকুন।'
                  : `পরবর্তী রক্তদানের জন্য আরো ${toBanglaNumber(remainingDays)} দিন পর যোগাযোগ করুন।`}
              </span>
            </div>
            {onLogDonationClick && (
              <button
                onClick={onLogDonationClick}
                className="text-[10px] font-black text-red-600 hover:text-red-700 flex items-center gap-0.5 shrink-0 ml-2"
              >
                লগ করুন <ArrowRight size={11} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

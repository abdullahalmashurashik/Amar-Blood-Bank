import React, { useMemo } from 'react';
import { Donor } from '@/src/types';
import { Droplet, Activity, Users, ShieldAlert, CheckCircle2, Clock, ChevronRight, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

interface BloodStockCardProps {
  donors: Donor[];
  onSelectGroup?: (group: string) => void;
  className?: string;
}

const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const toBanglaNumber = (num: number | string): string => {
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, d => banglaDigits[parseInt(d, 10)]);
};

export default function BloodStockCard({
  donors = [],
  onSelectGroup,
  className = ''
}: BloodStockCardProps) {
  const { stockStats, overallMetrics } = useMemo(() => {
    const now = Date.now();
    const ninetyDaysAgo = now - 90 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    let totalAvailable = 0;
    let totalRecentDonations = 0;
    let totalResting = 0;
    let criticalGroupsCount = 0;
    let sufficientGroupsCount = 0;

    const stats = ALL_BLOOD_GROUPS.map((group) => {
      // Find all donors matching this blood group
      const matching = donors.filter(
        d => (d.bloodGroup || '').trim().toUpperCase() === group.toUpperCase()
      );

      let availableCount = 0;
      let restingCount = 0;
      let recentDonationsCount = 0;

      matching.forEach((donor) => {
        // Collect all donation logs for this donor
        const dates: string[] = [];
        if (Array.isArray(donor.donationHistory)) {
          donor.donationHistory.forEach(dateStr => {
            if (dateStr) dates.push(dateStr);
          });
        }
        if (donor.lastDonationDate) {
          dates.push(donor.lastDonationDate);
        }

        // Check if donor has recent donations in the last 90 days
        let isRecovering = false;
        dates.forEach((dStr) => {
          try {
            const time = new Date(dStr.split('T')[0]).getTime();
            if (!isNaN(time) && time >= ninetyDaysAgo && time <= now) {
              isRecovering = true;
              if (time >= thirtyDaysAgo) {
                recentDonationsCount += 1;
              }
            }
          } catch {
            // Ignore date parsing errors
          }
        });

        if (isRecovering) {
          restingCount += 1;
          totalRecentDonations += 1;
        } else {
          availableCount += 1;
        }
      });

      totalAvailable += availableCount;
      totalResting += restingCount;

      // Determine stock status tier based on available donors & recent logs
      let status: 'high' | 'medium' | 'low';
      let statusLabel: string;
      let statusColor: {
        bg: string;
        text: string;
        border: string;
        bar: string;
        dot: string;
      };

      if (availableCount >= 4) {
        status = 'high';
        statusLabel = 'পর্যাপ্ত';
        sufficientGroupsCount += 1;
        statusColor = {
          bg: 'bg-emerald-50',
          text: 'text-emerald-700',
          border: 'border-emerald-200',
          bar: 'bg-emerald-500',
          dot: 'bg-emerald-500'
        };
      } else if (availableCount >= 2) {
        status = 'medium';
        statusLabel = 'মধ্যম';
        statusColor = {
          bg: 'bg-amber-50',
          text: 'text-amber-700',
          border: 'border-amber-200',
          bar: 'bg-amber-500',
          dot: 'bg-amber-500'
        };
      } else {
        status = 'low';
        statusLabel = availableCount === 0 ? 'সংকটপূর্ণ' : 'সীমিত';
        criticalGroupsCount += 1;
        statusColor = {
          bg: 'bg-rose-50',
          text: 'text-rose-700',
          border: 'border-rose-200',
          bar: 'bg-rose-500',
          dot: 'bg-rose-500'
        };
      }

      // Percentage availability gauge (max scale at 5 donors)
      const availabilityPct = Math.min(100, Math.max(10, Math.round((availableCount / 5) * 100)));

      return {
        group,
        totalDonors: matching.length,
        availableCount,
        restingCount,
        recentDonationsCount,
        status,
        statusLabel,
        statusColor,
        availabilityPct
      };
    });

    return {
      stockStats: stats,
      overallMetrics: {
        totalAvailable,
        totalResting,
        totalRecentDonations,
        criticalGroupsCount,
        sufficientGroupsCount
      }
    };
  }, [donors]);

  return (
    <div className={`bg-white border border-gray-150 rounded-[32px] p-5 sm:p-6 shadow-xs ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="bg-red-50 p-2.5 rounded-2xl text-red-600 shadow-inner">
            <Droplet size={22} className="fill-red-600/10" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-gray-900 leading-tight flex items-center gap-2">
              ব্লাড স্টক স্ট্যাটাস
              <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                লাইভ লগ
              </span>
            </h3>
            <p className="text-[11px] text-gray-500 font-bold mt-0.5">
              সাম্প্রতিক রক্তদান হিস্ট্রি ও প্রস্তুত রক্তদাতার ভিত্তিতে হিসাবকৃত
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1 text-[11px] font-bold text-gray-400 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
          <Activity size={13} className="text-emerald-500" />
          <span>প্রস্তুত দাতা: {toBanglaNumber(overallMetrics.totalAvailable)} জন</span>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <div className="bg-emerald-50/70 border border-emerald-100 p-3 rounded-2xl flex flex-col">
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <CheckCircle2 size={12} className="text-emerald-600" /> মোট প্রস্তুত দাতা
          </span>
          <span className="text-base sm:text-lg font-black text-emerald-700 mt-0.5">
            {toBanglaNumber(overallMetrics.totalAvailable)} <span className="text-xs font-bold">জন</span>
          </span>
        </div>

        <div className="bg-amber-50/70 border border-amber-100 p-3 rounded-2xl flex flex-col">
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <Clock size={12} className="text-amber-600" /> বিশ্রামে (সাম্প্রতিক)
          </span>
          <span className="text-base sm:text-lg font-black text-amber-700 mt-0.5">
            {toBanglaNumber(overallMetrics.totalResting)} <span className="text-xs font-bold">জন</span>
          </span>
        </div>

        <div className={`p-3 rounded-2xl border flex flex-col ${
          overallMetrics.criticalGroupsCount > 0
            ? 'bg-rose-50/70 border-rose-100'
            : 'bg-gray-50 border-gray-100'
        }`}>
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <ShieldAlert size={12} className={overallMetrics.criticalGroupsCount > 0 ? 'text-rose-500' : 'text-gray-400'} /> 
            সংকটপূর্ণ গ্রুপ
          </span>
          <span className={`text-base sm:text-lg font-black mt-0.5 ${
            overallMetrics.criticalGroupsCount > 0 ? 'text-rose-600' : 'text-gray-700'
          }`}>
            {toBanglaNumber(overallMetrics.criticalGroupsCount)} <span className="text-xs font-bold">টি</span>
          </span>
        </div>
      </div>

      {/* 8 Blood Groups Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stockStats.map((item) => (
          <motion.div
            key={item.group}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectGroup?.(item.group)}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${
              item.status === 'low'
                ? 'bg-rose-50/40 border-rose-200/80 hover:border-rose-400'
                : item.status === 'medium'
                ? 'bg-amber-50/40 border-amber-200/80 hover:border-amber-400'
                : 'bg-emerald-50/40 border-emerald-200/80 hover:border-emerald-400'
            }`}
          >
            {/* Top row: Blood Group Badge & Status Badge */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-8 h-8 rounded-xl bg-white shadow-xs border border-gray-100 flex items-center justify-center font-black text-sm text-gray-900">
                  {item.group}
                </span>
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${item.statusColor.bg} ${item.statusColor.text} ${item.statusColor.border}`}>
                {item.statusLabel}
              </span>
            </div>

            {/* Counts */}
            <div className="space-y-1 my-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-bold text-gray-600">প্রস্তুত:</span>
                <span className="text-xs font-black text-gray-900">
                  {toBanglaNumber(item.availableCount)} জন
                </span>
              </div>

              {item.restingCount > 0 ? (
                <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium">
                  <span>বিশ্রামে:</span>
                  <span className="font-bold text-amber-600">{toBanglaNumber(item.restingCount)} জন</span>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[10px] text-gray-400 font-medium">
                  <span>মোট নিবন্ধিত:</span>
                  <span className="font-bold text-gray-600">{toBanglaNumber(item.totalDonors)} জন</span>
                </div>
              )}
            </div>

            {/* Availability Mini Progress Bar */}
            <div className="w-full bg-gray-200/70 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className={`h-full rounded-full transition-all duration-500 ${item.statusColor.bar}`}
                style={{ width: `${item.availabilityPct}%` }}
              />
            </div>

            {/* Hover/Tap hint */}
            <div className="mt-2.5 pt-2 border-t border-black/5 flex items-center justify-between text-[10px] font-bold text-gray-500 group-hover:text-red-600">
              <span>রক্তদাতা দেখুন</span>
              <ChevronRight size={12} className="text-gray-400" />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Explanation Footnote */}
      <div className="mt-4 pt-3.5 border-t border-gray-100 flex items-center gap-2 text-[10px] text-gray-400">
        <Sparkles size={13} className="text-red-500 shrink-0" />
        <span>
          নীতিমালা: শেষ রক্তদানের পর ৯০ দিন পার হলে রক্তদাতাকে স্বয়ংক্রিয়ভাবে <strong>প্রস্তুত</strong> হিসেবে গণনা করা হয়।
        </span>
      </div>
    </div>
  );
}

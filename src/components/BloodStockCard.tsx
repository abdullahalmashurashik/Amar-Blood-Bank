import React, { useMemo } from 'react';
import { Donor } from '@/src/types';
import { ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import { motion } from 'motion/react';

interface BloodStockCardProps {
  donors: Donor[];
  onSelectGroup?: (group: string) => void;
  className?: string;
}

const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'];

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
    <div className={`flex flex-col gap-2.5 ${className}`}>
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-emerald-50/70 border border-emerald-100 p-2 sm:p-2.5 rounded-[16px] sm:rounded-[20px] flex flex-col items-center text-center gap-0.5 min-w-0">
          <div className="text-emerald-600"><CheckCircle2 size={16} /></div>
          <span className="text-[9px] sm:text-[10px] font-bold text-gray-500 leading-tight">
            মোট প্রস্তুত দাতা
          </span>
          <span className="text-base sm:text-lg font-black text-emerald-700 leading-tight">
            {toBanglaNumber(overallMetrics.totalAvailable)} <span className="text-[10px] font-bold">জন</span>
          </span>
        </div>

        <div className="bg-amber-50/70 border border-amber-100 p-2 sm:p-2.5 rounded-[16px] sm:rounded-[20px] flex flex-col items-center text-center gap-0.5 min-w-0">
          <div className="text-amber-600"><Clock size={16} /></div>
          <span className="text-[9px] sm:text-[10px] font-bold text-gray-500 leading-tight">
            বিশ্রামে
          </span>
          <span className="text-base sm:text-lg font-black text-amber-700 leading-tight">
            {toBanglaNumber(overallMetrics.totalResting)} <span className="text-[10px] font-bold">জন</span>
          </span>
        </div>

        <div className={`p-2 sm:p-2.5 rounded-[16px] sm:rounded-[20px] border flex flex-col items-center text-center gap-0.5 min-w-0 ${
          overallMetrics.criticalGroupsCount > 0
            ? 'bg-rose-50/70 border-rose-100'
            : 'bg-gray-50 border-gray-100'
        }`}>
          <div className={overallMetrics.criticalGroupsCount > 0 ? 'text-rose-500' : 'text-gray-400'}>
            <ShieldAlert size={16} />
          </div>
          <span className="text-[9px] sm:text-[10px] font-bold text-gray-500 leading-tight">
            সংকটপূর্ণ গ্রুপ
          </span>
          <span className={`text-base sm:text-lg font-black leading-tight ${
            overallMetrics.criticalGroupsCount > 0 ? 'text-rose-600' : 'text-gray-700'
          }`}>
            {toBanglaNumber(overallMetrics.criticalGroupsCount)} <span className="text-[10px] font-bold">টি</span>
          </span>
        </div>
      </div>

      {/* 9 Blood Groups Grid */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {stockStats.map((item) => (
          <motion.div
            key={item.group}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelectGroup?.(item.group)}
            className={`px-2 py-2.5 sm:p-3 rounded-[16px] sm:rounded-[20px] border transition-all cursor-pointer relative overflow-hidden flex flex-col items-center justify-center text-center gap-1 min-w-0 ${
              item.status === 'low'
                ? 'bg-rose-50/50 border-rose-200/80 hover:border-rose-400'
                : item.status === 'medium'
                ? 'bg-amber-50/50 border-amber-200/80 hover:border-amber-400'
                : 'bg-emerald-50/50 border-emerald-200/80 hover:border-emerald-400'
            }`}
          >
            <span className={`font-black text-gray-900 leading-tight ${item.group.length > 4 ? 'text-[10px] sm:text-xs' : 'text-sm sm:text-base'}`}>
              {item.group}
            </span>

            <span className={`text-[8px] sm:text-[9px] font-black px-1.5 py-0.5 rounded-full border leading-none whitespace-nowrap ${item.statusColor.bg} ${item.statusColor.text} ${item.statusColor.border}`}>
              {item.statusLabel}
            </span>

            <span className="text-[9px] sm:text-[10px] font-bold text-gray-700 leading-tight whitespace-nowrap">
              {toBanglaNumber(item.availableCount)} জন
            </span>

            <div className="w-full bg-gray-200/70 h-1 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${item.statusColor.bar}`}
                style={{ width: `${item.availabilityPct}%` }}
              />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

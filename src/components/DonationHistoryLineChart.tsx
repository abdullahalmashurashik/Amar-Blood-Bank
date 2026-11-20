import React, { useMemo, useState } from 'react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Area, 
  AreaChart 
} from 'recharts';
import { TrendingUp, Calendar, Droplet, Award, Activity } from 'lucide-react';

interface DonationHistoryLineChartProps {
  donationHistory?: string[];
  lastDonationDate?: string;
  className?: string;
}

const BANGLA_MONTHS_SHORT = [
  'জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'
];

const BANGLA_MONTHS_FULL = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

const toBanglaNumber = (num: number | string): string => {
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, d => banglaDigits[parseInt(d, 10)]);
};

export default function DonationHistoryLineChart({
  donationHistory = [],
  lastDonationDate,
  className = ''
}: DonationHistoryLineChartProps) {
  const [chartType, setChartType] = useState<'monthly' | 'cumulative'>('monthly');

  // Compute 12-month data window ending at current month
  const { chartData, total12Months, maxInMonth, activeMonthsCount } = useMemo(() => {
    const now = new Date();
    const months: Array<{
      key: string;
      name: string;
      fullName: string;
      year: number;
      month: number;
      donations: number;
      cumulative: number;
    }> = [];

    // Deduplicate all donation dates
    const allDates = Array.from(
      new Set([
        ...donationHistory.filter(Boolean),
        ...(lastDonationDate ? [lastDonationDate] : [])
      ])
    );

    // Build 12 months array
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yr = d.getFullYear();
      const m = d.getMonth();
      const key = `${yr}-${String(m + 1).padStart(2, '0')}`;
      
      const shortYear = `'${String(yr).slice(-2)}`;
      const name = `${BANGLA_MONTHS_SHORT[m]} ${toBanglaNumber(shortYear)}`;
      const fullName = `${BANGLA_MONTHS_FULL[m]} ${toBanglaNumber(yr)}`;

      months.push({
        key,
        name,
        fullName,
        year: yr,
        month: m,
        donations: 0,
        cumulative: 0
      });
    }

    // Populate donation counts
    allDates.forEach((dateStr) => {
      if (!dateStr) return;
      try {
        const d = new Date(dateStr.split('T')[0]);
        if (!isNaN(d.getTime())) {
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const targetMonth = months.find(m => m.key === key);
          if (targetMonth) {
            targetMonth.donations += 1;
          }
        }
      } catch {
        // Ignore invalid dates
      }
    });

    // Calculate cumulative donations across 12 months
    let runTotal = 0;
    let maxCount = 0;
    let activeCount = 0;

    months.forEach((m) => {
      runTotal += m.donations;
      m.cumulative = runTotal;
      if (m.donations > maxCount) maxCount = m.donations;
      if (m.donations > 0) activeCount += 1;
    });

    return {
      chartData: months,
      total12Months: runTotal,
      maxInMonth: maxCount,
      activeMonthsCount: activeCount
    };
  }, [donationHistory, lastDonationDate]);

  const yDomainMax = useMemo(() => {
    if (chartType === 'cumulative') {
      return Math.max(total12Months + 1, 3);
    }
    return Math.max(maxInMonth + 1, 2);
  }, [chartType, total12Months, maxInMonth]);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-gray-900/95 text-white p-3 rounded-2xl shadow-xl text-xs backdrop-blur-md border border-gray-800">
          <p className="font-bold text-gray-300 mb-1">{data.fullName}</p>
          <div className="flex items-center gap-1.5 text-red-400 font-black">
            <span className="w-2 h-2 rounded-full bg-red-500 inline-block animate-pulse" />
            <span>
              {chartType === 'monthly'
                ? `রক্তদান: ${toBanglaNumber(data.donations)} বার`
                : `মোট সমন্বিত রক্তদান: ${toBanglaNumber(data.cumulative)} বার`}
            </span>
          </div>
          {data.donations > 0 ? (
            <p className="text-[10px] text-emerald-400 font-bold mt-1">✓ রক্তদান সম্পন্ন</p>
          ) : (
            <p className="text-[10px] text-gray-400 font-medium mt-1">এই মাসে রক্তদান হয়নি</p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className={`bg-white border border-gray-150 rounded-[32px] p-5 sm:p-6 shadow-xs ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="bg-red-50 p-2.5 rounded-2xl text-red-600 shadow-inner">
            <TrendingUp size={20} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-gray-900 leading-tight flex items-center gap-1.5">
              গত ১২ মাসের রক্তদানের গ্রাফ
              <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">
                recharts
              </span>
            </h3>
            <p className="text-[11px] text-gray-500 font-bold mt-0.5">
              বিগত ১২ মাসের মাসিক রক্তদান ও ধারাবাহিকতা চিত্র
            </p>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex bg-gray-100 p-1 rounded-xl self-start sm:self-auto">
          <button
            onClick={() => setChartType('monthly')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              chartType === 'monthly'
                ? 'bg-white text-red-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            মাসিক
          </button>
          <button
            onClick={() => setChartType('cumulative')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              chartType === 'cumulative'
                ? 'bg-white text-red-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            ক্রমপুঞ্জিত
          </button>
        </div>
      </div>

      {/* Key Metric Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <div className="bg-red-50/60 border border-red-100/80 p-3 rounded-2xl flex flex-col">
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <Droplet size={11} className="text-red-500" /> ১২ মাসে রক্তদান
          </span>
          <span className="text-base sm:text-lg font-black text-red-600 mt-0.5">
            {toBanglaNumber(total12Months)} <span className="text-xs font-bold">বার</span>
          </span>
        </div>

        <div className="bg-gray-50 border border-gray-100 p-3 rounded-2xl flex flex-col">
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <Calendar size={11} className="text-gray-400" /> সক্রিয় মাস
          </span>
          <span className="text-base sm:text-lg font-black text-gray-800 mt-0.5">
            {toBanglaNumber(activeMonthsCount)} <span className="text-xs font-bold">মাস</span>
          </span>
        </div>

        <div className="bg-emerald-50/60 border border-emerald-100/80 p-3 rounded-2xl flex flex-col">
          <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
            <Award size={11} className="text-emerald-500" /> দাতা স্ট্যাটাস
          </span>
          <span className="text-xs sm:text-sm font-black text-emerald-700 mt-1 truncate">
            {total12Months >= 3
              ? 'নিয়মিত দাতা'
              : total12Months >= 1
              ? 'সক্রিয় দাতা'
              : 'প্রস্তুত রক্তদাতা'}
          </span>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-[210px] sm:h-[230px] w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
            <defs>
              <linearGradient id="donationAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#dc2626" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#dc2626" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              interval={1}
              tick={{ fontSize: 9, fontWeight: 700, fill: '#64748b' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              domain={[0, yDomainMax]}
              tick={{ fontSize: 9, fontWeight: 700, fill: '#94a3b8' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey={chartType === 'monthly' ? 'donations' : 'cumulative'}
              stroke="#dc2626"
              strokeWidth={3}
              fill="url(#donationAreaGradient)"
              dot={{ r: 3.5, fill: '#dc2626', strokeWidth: 2, stroke: '#ffffff' }}
              activeDot={{ r: 6.5, fill: '#ef4444', stroke: '#ffffff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Chart Note / Encouragement */}
      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
        <div className="flex items-center gap-1.5">
          <Activity size={12} className="text-red-500" />
          <span>
            {total12Months > 0
              ? `বিগত ১২ মাসে মোট ${toBanglaNumber(total12Months)} বার রক্তদানের মহৎ অবদান রেকর্ড করা হয়েছে।`
              : 'গত ১২ মাসে কোনো রক্তদান রেকর্ড নেই। সুস্থ থাকলে প্রতি ৩ মাস পর রক্তদান করুন।'}
          </span>
        </div>
      </div>
    </div>
  );
}

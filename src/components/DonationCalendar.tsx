import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Droplet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DonationCalendarProps {
  donationHistory: string[];
}

export default function DonationCalendar({ donationHistory }: DonationCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Helper to format Date to YYYY-MM-DD in local time
  const formatDateString = (y: number, m: number, d: number) => {
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday, 1 = Monday, etc.

  // Parse donation dates
  const donationSet = new Set(donationHistory.map(d => d.split('T')[0]));

  // Calculate eligibility periods
  const parsedDonationDates = donationHistory
    .map(d => new Date(d.split('T')[0]))
    .sort((a, b) => a.getTime() - b.getTime());

  // Check if a specific date is within 90 days of ANY donation date
  const getDonationStatus = (dateStr: string) => {
    const targetTime = new Date(dateStr).getTime();
    if (isNaN(targetTime)) return { status: 'eligible' };

    // Check if it's an exact donation date
    if (donationSet.has(dateStr)) {
      return { status: 'donated' };
    }

    // Check if it falls within 90 days AFTER any donation date
    for (const donDate of parsedDonationDates) {
      const donTime = donDate.getTime();
      const diffDays = (targetTime - donTime) / (1000 * 60 * 60 * 24);
      if (diffDays > 0 && diffDays <= 90) {
        return { 
          status: 'recovery', 
          daysLeft: Math.ceil(90 - diffDays) 
        };
      }
    }

    return { status: 'eligible' };
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Month names in Bengali
  const banglaMonths = [
    "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
    "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
  ];

  // Convert numbers to Bengali
  const toBanglaNumber = (num: number | string) => {
    const banglaDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return num.toString().replace(/\d/g, d => banglaDigits[parseInt(d)]);
  };

  const daysOfWeek = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

  const monthName = banglaMonths[month];

  // For Summary
  const latestDonation = parsedDonationDates[parsedDonationDates.length - 1];
  let nextEligibleDate = null;
  let remainingDays = 0;

  if (latestDonation) {
    nextEligibleDate = new Date(latestDonation.getTime() + 90 * 24 * 60 * 60 * 1000);
    remainingDays = Math.ceil((nextEligibleDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }

  return (
    <div className="bg-white border border-gray-150 rounded-[32px] p-5 sm:p-6 shadow-xs mt-6">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <div className="bg-red-50 p-2 rounded-xl text-red-600">
            <CalendarIcon size={18} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-gray-900 leading-tight">রক্তদান এলিজিবিলিটি ক্যালেন্ডার</h3>
            <p className="text-[10px] sm:text-xs font-bold text-gray-400">রক্তদানের সঠিক সময় ও ইতিহাস</p>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-100 p-1.5 rounded-xl">
          <button 
            onClick={handlePrevMonth}
            className="p-1 hover:bg-white hover:shadow-xs rounded-lg transition-all text-gray-500 hover:text-gray-800"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs sm:text-sm font-black text-gray-800 px-2 min-w-[100px] text-center">
            {monthName} {toBanglaNumber(year)}
          </span>
          <button 
            onClick={handleNextMonth}
            className="p-1 hover:bg-white hover:shadow-xs rounded-lg transition-all text-gray-500 hover:text-gray-800"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-red-50/50 border border-red-100/50 p-3.5 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center gap-1.5 text-red-600 text-[10px] font-black uppercase tracking-wider mb-1">
            <Droplet size={12} className="fill-red-500" />
            <span>সর্বশেষ রক্তদান</span>
          </div>
          <p className="text-sm font-black text-gray-800">
            {latestDonation ? toBanglaNumber(latestDonation.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })) : 'কোনো রেকর্ড নেই'}
          </p>
        </div>

        <div className={`p-3.5 rounded-2xl border flex flex-col justify-between ${
          remainingDays > 0 
            ? 'bg-amber-50/50 border-amber-100/50 text-amber-800' 
            : 'bg-emerald-50/50 border-emerald-100/50 text-emerald-800'
        }`}>
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider mb-1">
            {remainingDays > 0 ? (
              <>
                <AlertCircle size={12} className="text-amber-500" />
                <span className="text-amber-600">পরবর্তী রক্তদান</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={12} className="text-emerald-500" />
                <span className="text-emerald-600">রক্তদান যোগ্যতা</span>
              </>
            )}
          </div>
          <p className="text-sm font-black text-gray-800">
            {remainingDays > 0 
              ? `${toBanglaNumber(remainingDays)} দিন পর উপযুক্ত` 
              : 'আপনি এখন রক্ত দিতে পারবেন'}
          </p>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="border border-gray-100 rounded-2xl overflow-hidden bg-gray-50/30 p-2.5">
        {/* Days of Week */}
        <div className="grid grid-cols-7 text-center mb-1.5">
          {daysOfWeek.map((day, i) => (
            <div key={i} className="text-[10px] font-black text-gray-400 py-1.5 uppercase">
              {day}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty Padding Cells */}
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square bg-transparent" />
          ))}

          {/* Actual Days */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateStr = formatDateString(year, month, dayNum);
            const { status } = getDonationStatus(dateStr);

            let cellClass = "bg-white text-gray-700 hover:bg-gray-100/70 border-gray-100";
            let dotEl = null;

            if (status === 'donated') {
              cellClass = "bg-red-600 text-white font-black border-red-600 shadow-sm shadow-red-100";
              dotEl = <Droplet size={8} className="fill-white text-white absolute bottom-1" />;
            } else if (status === 'recovery') {
              cellClass = "bg-amber-100/80 text-amber-950 border-amber-200/50 font-bold";
              dotEl = <div className="w-1 h-1 rounded-full bg-amber-500 absolute bottom-1.5" />;
            } else {
              // Current date check
              const isToday = new Date().toDateString() === new Date(year, month, dayNum).toDateString();
              if (isToday) {
                cellClass = "bg-gray-900 text-white font-black border-gray-900";
              }
            }

            return (
              <div
                key={`day-${dayNum}`}
                className={`aspect-square rounded-xl border flex flex-col items-center justify-center relative text-[11px] sm:text-xs transition-all cursor-default select-none ${cellClass}`}
                title={status === 'recovery' ? 'রিকভারি পিরিয়ড (রক্তদানের অনুপযুক্ত)' : status === 'donated' ? 'রক্তদানের দিন' : 'রক্তদানের যোগ্য দিন'}
              >
                <span>{toBanglaNumber(dayNum)}</span>
                {dotEl}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 mt-4 pt-4 border-t border-gray-50 text-[10px] sm:text-xs font-bold text-gray-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 rounded-md bg-red-600 flex items-center justify-center">
            <Droplet size={8} className="fill-white text-white" />
          </div>
          <span>রক্তদানের রেকর্ড</span>
        </div>
        
        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 rounded-md bg-amber-100 border border-amber-200" />
          <span>অনুপযুক্ত সময় (৯০ দিন)</span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 rounded-md bg-white border border-gray-150" />
          <span>রক্তদানের যোগ্য দিন</span>
        </div>
      </div>
    </div>
  );
}

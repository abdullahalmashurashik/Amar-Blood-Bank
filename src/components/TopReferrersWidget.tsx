import React from 'react';
import { motion } from 'motion/react';
import { BadgeCheck } from 'lucide-react';
import { hasBlueBadge } from '../utils/profile';

interface TopReferrersWidgetProps {
  topReferrers: any[];
}

const TopReferrersWidget: React.FC<TopReferrersWidgetProps> = ({ topReferrers }) => {
  if (!topReferrers || topReferrers.length === 0) {
    return null;
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-5 rounded-[24px] border border-amber-100 shadow-sm mt-2"
    >
      <div className="flex items-center gap-2 mb-4 border-b border-amber-50 pb-3">
        <span className="text-2xl">🏆</span>
        <h3 className="font-black text-amber-600 text-lg tracking-tight">টপ রেফারার লিডারবোর্ড</h3>
      </div>
      <div className="flex flex-col gap-2">
        {topReferrers.map((donor, index) => (
          <motion.div 
            key={donor.uid || index}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className="flex items-center justify-between p-3 bg-gradient-to-r from-amber-50/50 to-transparent rounded-2xl border border-amber-50/50"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-amber-700 font-black text-sm">
                {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
              </div>
              <span className="font-bold text-gray-800 text-sm truncate max-w-[120px] flex items-center gap-1">{donor.name} {hasBlueBadge(donor) && <BadgeCheck size={14} className="text-white fill-[#1877F2] shrink-0" />}</span>
            </div>
            <div className="bg-white px-3 py-1.5 rounded-full shadow-sm border border-amber-100">
              <span className="font-black text-amber-600 text-[11px] uppercase tracking-widest">{donor.referralCount || 0} রেফারেল</span>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

export default TopReferrersWidget;

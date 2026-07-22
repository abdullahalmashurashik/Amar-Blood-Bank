import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';

interface CustomSelectProps {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  error?: boolean;
}

export default function CustomSelect({ label, value, options, onChange, className = '', placeholder = 'নির্বাচন করুন', error = false }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div 
        className={`relative cursor-pointer ${className}`}
        onClick={() => setIsOpen(true)}
      >
        <div className={`p-2.5 border ${error ? 'border-red-500' : 'border-gray-200'} rounded-xl text-sm bg-white flex justify-between items-center transition-all hover:border-gray-300`}>
          <span className={value ? 'text-gray-900 font-medium' : 'text-gray-400'}>
            {value || placeholder}
          </span>
          <ChevronDown size={14} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <span className="font-bold text-gray-900 text-base">{label}</span>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm bg-white w-8 h-8 rounded-full flex items-center justify-center shadow-sm border border-gray-100"
                >
                  ✕
                </button>
              </div>
              
              <div className="overflow-y-auto p-2">
                {options.map((option, idx) => {
                  if (option.startsWith('---header:')) {
                    const headerText = option.replace('---header:', '');
                    return (
                      <div key={idx} className="px-4 py-2 text-[10px] font-black text-gray-400 uppercase tracking-widest mt-2 first:mt-0">
                        {headerText}
                      </div>
                    );
                  }
                  if (option === '---separator---') {
                    return <div key={idx} className="h-px bg-gray-100 my-2 mx-4" />;
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        onChange(option);
                        setIsOpen(false);
                      }}
                      className={`w-full text-left p-4 rounded-2xl flex items-center justify-between transition-colors ${
                        value === option ? 'bg-red-50 text-red-600' : 'hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <span className="font-medium text-sm">{option}</span>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                        value === option ? 'border-red-500 bg-red-500' : 'border-gray-200'
                      }`}>
                        {value === option && <Check size={12} className="text-white" strokeWidth={4} />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 bg-gray-50 border-t border-gray-100 sm:hidden">
                <button 
                   onClick={() => setIsOpen(false)}
                   className="w-full bg-white border border-gray-200 py-3 rounded-xl font-bold text-gray-600 shadow-sm"
                >
                    বন্ধ করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

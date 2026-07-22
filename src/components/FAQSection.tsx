import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, HelpCircle, X } from 'lucide-react';

interface FAQItemProps {
  question: string;
  answer: string;
}

const FAQItem: React.FC<FAQItemProps> = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-gray-100  last:border-0">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-4 flex items-center justify-between gap-4 text-left group"
      >
        <span className="text-sm font-bold text-gray-700  group-hover:text-red-600 :text-red-400 transition-colors">
          {question}
        </span>
        <ChevronDown 
          size={18} 
          className={`text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <p className="text-[13px] text-gray-500  leading-relaxed pb-4 px-1">
              {answer}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface FAQSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

const FAQSection: React.FC<FAQSectionProps> = ({ isOpen, onClose }) => {
  const faqs = [
    {
      question: "রক্তদানের জন্য কী কী যোগ্যতা প্রয়োজন?",
      answer: "রক্তদাতার বয়স ১৮ থেকে ৬০ বছরের মধ্যে হতে হবে। ওজন কমপক্ষে ৫০ কেজি হওয়া প্রয়োজন। হিমোগ্লোবিনের মাত্রা সঠিক থাকা এবং শরীর সুস্থ থাকা জরুরি। রক্তদানের অন্তত ৩-৪ মাস আগে অন্য কোনো অসুস্থতা বা অপারেশন না হওয়া ভালো।"
    },
    {
      question: "কতদিন পর পর রক্ত দান করা যায়?",
      answer: "একজন সুস্থ পুরুষ প্রতি ৩ মাস পর পর এবং সুস্থ নারী প্রতি ৪ মাস পর পর রক্ত দান করতে পারেন। এটি শরীরের জন্য কোনো ক্ষতিকর নয়, বরং নতুন রক্তকণিকা তৈরিতে সাহায্য করে।"
    },
    {
      question: "রক্তদানের পর কী কী সতর্কতা অবলম্বন করা উচিত?",
      answer: "রক্তদানের পর পর্যাপ্ত পানি ও তরল খাবার গ্রহণ করুন। অন্তত ১০-১৫ মিনিট বিশ্রাম নিন। সেই দিন ভারী কোনো কাজ বা ব্যায়াম করা থেকে বিরত থাকুন। কোনো অস্বস্তি হলে দ্রুত চিকিৎসকের পরামর্শ নিন।"
    },
    {
      question: "লাল ভেরিফাইড ব্যাজ কীভাবে পাবো?",
      answer: "প্লাটফর্মে কমপক্ষে ৩ বার রক্ত দান সম্পন্ন করলে আপনি প্রোফাইল সেকশন থেকে ভেরিফিকেশন রিকোয়েস্ট পাঠাতে পারবেন। এডমিন আপনার তথ্য যাচাই করে ব্যাজ প্রদান করবেন।"
    },
    {
      question: "জরুরি প্রয়োজনে কীভাবে রক্ত খুঁজবো?",
      answer: "হোম পেজ থেকে 'রক্তদাতা খুঁজুন' বাটনে ক্লিক করে নির্দিষ্ট ব্লাড গ্রুপ এবং এলাকা অনুযায়ী রক্তদাতা সার্চ করতে পারেন। এছাড়া 'জরুরি রিকোয়েস্ট' সেকশনে গিয়ে নিজের প্রয়োজন পোস্ট করতে পারেন।"
    },
    {
      question: "প্রোফাইল ১০০% সম্পন্ন করা কেন জরুরি?",
      answer: "সম্পূর্ণ প্রোফাইল অন্যান্য ব্যবহারকারীদের আপনার ওপর ভরসা করতে সাহায্য করে। সঠিক ঠিকানা ও ফোন নম্বর থাকলে জরুরি প্রয়োজনে মানুষ দ্রুত আপনার সাথে যোগাযোগ করতে পারবে।"
    }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-full max-w-md bg-white  rounded-[32px] overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
          >
            <div className="p-6 border-b border-gray-100  flex items-center justify-between bg-white  sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="bg-red-50  p-2.5 rounded-2xl">
                  <HelpCircle className="text-red-600 " size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-900  leading-none">জিজ্ঞাসিত প্রশ্ন</h2>
                  <p className="text-[10px] font-bold text-gray-400  uppercase tracking-widest mt-1">FAQ & নির্দেশাবলী</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-gray-100 :bg-gray-800 rounded-full transition-colors"
              >
                <X size={24} className="text-gray-400" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <div className="flex flex-col">
                {faqs.map((faq, index) => (
                  <FAQItem key={index} question={faq.question} answer={faq.answer} />
                ))}
              </div>
              
              <div className="mt-8 p-4 bg-gray-50  rounded-2xl border border-gray-100 ">
                <p className="text-xs text-gray-500  text-center leading-relaxed">
                  আরও তথ্যের জন্য বা কারিগরি সহায়তার জন্য সরাসরি আমাদের সাপোর্ট টিমে যোগাযোগ করুন।
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default FAQSection;

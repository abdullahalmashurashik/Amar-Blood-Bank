import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldCheck, HelpCircle, Award, RotateCcw, CheckCircle2, AlertCircle, Heart, Sparkles, ChevronRight } from 'lucide-react';

interface HealthTipsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

const quizQuestions: Question[] = [
  {
    id: 1,
    question: "কত বছর বয়স থেকে একজন সুস্থ ব্যক্তি রক্তদান করতে পারেন?",
    options: ["১৫ বছর", "১৮ বছর", "২৫ বছর", "৩০ বছর"],
    correctAnswerIndex: 1,
    explanation: "১৮ থেকে ৬০ বছর বয়সী যেকোনো সুস্থ ব্যক্তি নির্দিষ্ট কিছু শর্ত পূরণ সাপেক্ষে নিরাপদে রক্তদান করতে পারেন।"
  },
  {
    id: 2,
    question: "রক্তদানের পর পুনরায় রক্ত দেওয়ার জন্য কতদিন অপেক্ষা করতে হয়?",
    options: ["১ মাস", "২ মাস", "৩ মাস বা ১২০ দিন", "৬ মাস"],
    correctAnswerIndex: 2,
    explanation: "পুরুষদের ক্ষেত্রে প্রতি ৩ মাস এবং নারীদের ক্ষেত্রে প্রতি ৪ মাস পর পর রক্তদান করা সম্পূর্ণ নিরাপদ।"
  },
  {
    id: 3,
    question: "রক্তদাতার সর্বনিম্ন ওজন কত হওয়া প্রয়োজন?",
    options: ["৪০ কেজি", "৪৫ কেজি", "৫০ কেজি", "৬০ কেজি"],
    correctAnswerIndex: 1,
    explanation: "রক্তদাতার ন্যূনতম ওজন অবশ্যই ৪৫ কেজি (৯৯ পাউন্ড) বা তার বেশি হতে হবে।"
  },
  {
    id: 4,
    question: "রক্তদান করলে রক্তদাতার শরীরের কী উপকার হয়?",
    options: [
      "রক্তচাপ বৃদ্ধি পায়", 
      "শরীরে নতুন রক্তকণিকা তৈরি হয় ও হৃদরোগের ঝুঁকি কমে", 
      "ওজন অনিয়ন্ত্রিতভাবে কমে যায়", 
      "শরীর অত্যন্ত দুর্বল হয়ে পড়ে"
    ],
    correctAnswerIndex: 1,
    explanation: "রক্তদান করলে অস্থিমজ্জা নতুন রক্তকণিকা তৈরিতে উদ্বুদ্ধ হয় এবং রক্তে আয়রনের ভারসাম্য বজায় থাকায় হৃদরোগ ও স্ট্রোকের ঝুঁকি কমে।"
  },
  {
    id: 5,
    question: "রক্তদানের দিন কোন খাবারটি গ্রহণ করা সবচেয়ে বেশি জরুরী?",
    options: ["ভারী মিষ্টিজাতীয় খাবার", "পর্যাপ্ত পানি ও স্বাস্থ্যকর তরল খাবার", "কড়া চা বা কফি", "ভাজাপোড়া ফাস্টফুড"],
    correctAnswerIndex: 1,
    explanation: "রক্তের তরল অংশ (প্লাজমা) দ্রুত পূরণ করতে রক্তদানের আগে ও পরে প্রচুর পানি, জুস বা স্যালাইন পান করা অত্যন্ত জরুরী।"
  }
];

const HealthTipsModal: React.FC<HealthTipsModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'tips' | 'quiz'>('tips');
  
  // Quiz State
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswerIndex, setSelectedAnswerIndex] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const currentQuestion = quizQuestions[currentQuestionIndex];

  const handleAnswerSelect = (index: number) => {
    if (isAnswered) return;
    setSelectedAnswerIndex(index);
    setIsAnswered(true);
    if (index === currentQuestion.correctAnswerIndex) {
      setScore(prev => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < quizQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setSelectedAnswerIndex(null);
      setIsAnswered(false);
    } else {
      setShowResult(true);
    }
  };

  const handleResetQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedAnswerIndex(null);
    setIsAnswered(false);
    setScore(0);
    setShowResult(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
        >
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
            transition={{ type: "spring", duration: 0.5 }}
            className="relative w-full max-w-lg bg-white rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Top Header */}
            <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-red-50 p-1.5 sm:p-2 rounded-xl">
                  <ShieldCheck className="text-red-600 animate-pulse" size={20} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-gray-900 leading-tight">আমার রক্তদান তথ্য ও কুইজ</h3>
                  <p className="text-[10px] sm:text-xs font-bold text-gray-400">সঠিক তথ্য জানুন, জীবন বাঁচান</p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors shrink-0">
                <X size={20} className="text-gray-400" />
              </button>
            </div>

            {/* Sub-navigation Tabs */}
            <div className="px-5 sm:px-6 pt-4 flex gap-2">
              <button
                onClick={() => setActiveTab('tips')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'tips' 
                    ? 'bg-red-50 text-red-600 border-2 border-red-100 shadow-sm' 
                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border border-transparent'
                }`}
              >
                <Heart size={14} className={activeTab === 'tips' ? 'fill-red-500' : ''} />
                হেলথ টিপস (FAQ)
              </button>
              <button
                onClick={() => setActiveTab('quiz')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'quiz' 
                    ? 'bg-red-50 text-red-600 border-2 border-red-100 shadow-sm' 
                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border border-transparent'
                }`}
              >
                <HelpCircle size={14} />
                রক্তদান কুইজ
              </button>
            </div>

            {/* Scrollable Content Container */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {activeTab === 'tips' ? (
                /* Health Tips Tab */
                <div className="space-y-4 sm:space-y-5">
                  <div className="bg-blue-50 border border-blue-100 p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex items-start gap-3 sm:gap-4">
                    <div className="text-2xl sm:text-3xl shrink-0">💧</div>
                    <div>
                      <h4 className="font-black text-blue-900 text-xs sm:text-sm">প্রচুর পানি পান করুন</h4>
                      <p className="text-[11px] sm:text-xs font-bold text-blue-700 mt-1 leading-relaxed">
                        রক্তদানের পূর্বে ও পরে শরীর হাইড্রেটেড রাখতে পর্যাপ্ত পানি বা ফলের রস পান করুন। এটি আপনার রক্তচাপ স্বাভাবিক রাখতে সাহায্য করবে।
                      </p>
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-100 p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex items-start gap-3 sm:gap-4">
                    <div className="text-2xl sm:text-3xl shrink-0">🥩</div>
                    <div>
                      <h4 className="font-black text-amber-900 text-xs sm:text-sm">আয়রন সমৃদ্ধ খাবার</h4>
                      <p className="text-[11px] sm:text-xs font-bold text-amber-700 mt-1 leading-relaxed">
                        রক্তে হিমোগ্লোবিনের মাত্রা ঠিক রাখতে ডিম, কলিজা, ডাল বা কচুশাকের মতো আয়রন সমৃদ্ধ খাবার নিয়মিত গ্রহণ করুন।
                      </p>
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-100 p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex items-start gap-3 sm:gap-4">
                    <div className="text-2xl sm:text-3xl shrink-0">😴</div>
                    <div>
                      <h4 className="font-black text-emerald-900 text-xs sm:text-sm">পর্যাপ্ত বিশ্রাম ও ঘুম</h4>
                      <p className="text-[11px] sm:text-xs font-bold text-emerald-700 mt-1 leading-relaxed">
                        রক্তদানের আগের রাতে অবশ্যই অন্তত ৭-৮ ঘণ্টা গভীর ও নিরবচ্ছিন্ন ঘুম নিশ্চিত করুন। এতে আপনার শরীর সতেজ থাকবে।
                      </p>
                    </div>
                  </div>

                  <div className="bg-red-50 border border-red-100 p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex items-start gap-3 sm:gap-4">
                    <div className="text-2xl sm:text-3xl shrink-0">🚬</div>
                    <div>
                      <h4 className="font-black text-red-900 text-xs sm:text-sm">ধূমপান ও ক্যাফেইন এড়িয়ে চলুন</h4>
                      <p className="text-[11px] sm:text-xs font-bold text-red-700 mt-1 leading-relaxed">
                        রক্তদানের অন্তত ৩ ঘণ্টা আগে ধূমপান এবং ক্যাফেইনযুক্ত পানীয় এড়িয়ে চলা উচিত।
                      </p>
                    </div>
                  </div>

                  {/* Daily Actionable Tips Section */}
                  <div className="pt-4 border-t border-gray-100 mt-4">
                    <h4 className="font-black text-gray-900 text-sm mb-3">দৈনিক করণীয় টিপস</h4>
                    <div className="space-y-3">
                      {[
                        { icon: "🍏", title: "সতেজ খাবার", description: "প্রতিদিন অন্তত একটি ফল খাওয়ার চেষ্টা করুন।" },
                        { icon: "🏃", title: "সক্রিয় থাকুন", description: "দিনের কিছুটা সময় কায়িক পরিশ্রম বা ব্যায়াম করুন।" },
                        { icon: "💤", title: "মানসিক স্বাস্থ্য", description: "দিনের শেষে কিছু সময় নিজের জন্য রাখুন, ভালো বই পড়ুন।" },
                      ].map((tip, index) => (
                        <div key={index} className="flex items-start gap-3 bg-white p-3 rounded-xl border border-gray-100">
                          <span className="text-xl">{tip.icon}</span>
                          <div>
                            <p className="font-bold text-xs text-gray-900">{tip.title}</p>
                            <p className="text-[10px] text-gray-500 font-medium">{tip.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Interactive Quiz Tab */
                <div className="space-y-4">
                  {!showResult ? (
                    <div>
                      {/* Progress Bar & Header */}
                      <div className="flex items-center justify-between text-xs font-bold text-gray-400 mb-2">
                        <span>প্রশ্ন: {currentQuestionIndex + 1} / {quizQuestions.length}</span>
                        <span className="text-red-500 font-extrabold">স্কোর: {score}</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden mb-5">
                        <div 
                          className="bg-red-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%` }}
                        />
                      </div>

                      {/* Question Card */}
                      <div className="bg-gray-50 border border-gray-100 p-5 rounded-3xl mb-4">
                        <h4 className="font-black text-gray-900 text-sm sm:text-base leading-relaxed">
                          {currentQuestion.question}
                        </h4>
                      </div>

                      {/* Answer Options */}
                      <div className="space-y-2.5">
                        {currentQuestion.options.map((option, index) => {
                          const isSelected = selectedAnswerIndex === index;
                          const isCorrectOption = currentQuestion.correctAnswerIndex === index;
                          let optionStyle = "bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300";

                          if (isAnswered) {
                            if (isCorrectOption) {
                              optionStyle = "bg-emerald-50 border-emerald-400 text-emerald-800 shadow-sm shadow-emerald-100/50";
                            } else if (isSelected) {
                              optionStyle = "bg-red-50 border-red-400 text-red-800 shadow-sm shadow-red-100/50";
                            } else {
                              optionStyle = "bg-white border-gray-100 text-gray-400 opacity-60";
                            }
                          }

                          return (
                            <button
                              key={index}
                              disabled={isAnswered}
                              onClick={() => handleAnswerSelect(index)}
                              className={`w-full p-4 rounded-2xl border text-left font-bold text-xs sm:text-sm transition-all flex items-center justify-between gap-3 ${optionStyle}`}
                            >
                              <span>{option}</span>
                              {isAnswered && isCorrectOption && (
                                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                              )}
                              {isAnswered && isSelected && !isCorrectOption && (
                                <AlertCircle size={16} className="text-red-500 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Explanation Block */}
                      <AnimatePresence>
                        {isAnswered && (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-4 p-4 bg-gray-50 border border-gray-100 rounded-2xl flex gap-2.5 items-start"
                          >
                            <Sparkles size={16} className="text-amber-500 mt-0.5 shrink-0" />
                            <div>
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">সঠিক তথ্য</p>
                              <p className="text-[11px] sm:text-xs font-bold text-gray-600 mt-0.5 leading-relaxed">
                                {currentQuestion.explanation}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Next Question / Finish Button */}
                      {isAnswered && (
                        <button
                          onClick={handleNextQuestion}
                          className="w-full mt-5 bg-red-600 text-white py-3 px-4 rounded-2xl font-black text-xs sm:text-sm shadow-lg shadow-red-100 hover:bg-red-700 transition-all active:scale-98 flex items-center justify-center gap-1"
                        >
                          {currentQuestionIndex === quizQuestions.length - 1 ? 'কুইজ শেষ করুন' : 'পরবর্তী প্রশ্ন'}
                          <ChevronRight size={16} />
                        </button>
                      )}
                    </div>
                  ) : (
                    /* Quiz Results Card */
                    <div className="text-center py-6">
                      <div className="w-20 h-20 bg-amber-50 border-2 border-amber-200 rounded-full flex items-center justify-center mx-auto mb-4 relative">
                        <Award size={40} className="text-amber-500" />
                        <Sparkles size={18} className="text-amber-400 absolute top-1 right-1 animate-bounce" />
                      </div>

                      <h4 className="text-xl font-black text-gray-900">
                        {score === quizQuestions.length ? "রক্তদান চ্যাম্পিয়ন! 🏆" : score >= 3 ? "চমৎকার জ্ঞান! 👏" : "আরো জানুন এবং উৎসাহিত হোন! ❤️"}
                      </h4>
                      <p className="text-xs font-bold text-gray-500 mt-1">
                        রক্তদান বিষয়ক কুইজে আপনার ফলাফল
                      </p>

                      <div className="my-6 bg-gray-50 border border-gray-100 p-5 rounded-3xl max-w-xs mx-auto">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">মোট কুইজ স্কোর</p>
                        <p className="text-4xl font-black text-gray-900 mt-1">
                          {score} / {quizQuestions.length}
                        </p>
                        <p className="text-[10px] sm:text-xs font-bold text-gray-500 mt-2 leading-relaxed px-2">
                          {score === quizQuestions.length 
                            ? "আপনি রক্তদানের সমস্ত সঠিক নিয়ম ও উপকারিতা সম্পর্কে সচেতন! আপনার জ্ঞান অনেক প্রশংসনীয়।" 
                            : score >= 3 
                              ? "আপনার রক্তদান বিষয়ক ভালো ধারণা রয়েছে। এই চমৎকার সচেতনতা ধরে রাখুন এবং অন্যকেও উৎসাহিত করুন।" 
                              : "রক্তদান এবং এর স্বাস্থ্য উপকারিতা সম্পর্কে বিস্তারিত জানতে পুনরায় হেলথ টিপসগুলো পড়ুন।"}
                        </p>
                      </div>

                      <div className="flex gap-2.5 max-w-xs mx-auto">
                        <button
                          onClick={handleResetQuiz}
                          className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-2xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5"
                        >
                          <RotateCcw size={16} />
                          আবার খেলুন
                        </button>
                        <button
                          onClick={() => setActiveTab('tips')}
                          className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-2xl font-black text-xs sm:text-sm shadow-md shadow-red-100 transition-all"
                        >
                          টিপসগুলো পড়ুন
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Footer Action */}
            <div className="p-5 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-4">
              <p className="text-[10px] sm:text-xs font-bold text-gray-400 italic">
                {activeTab === 'tips' ? "রক্তদান একটি মহৎ কাজ ও মহান ইবাদত।" : "অন্যকে রক্তদানে উৎসাহিত করতে পাশে থাকুন।"}
              </p>
              <button 
                onClick={onClose}
                className="bg-gray-900 text-white px-5 py-2.5 rounded-xl font-black text-xs hover:bg-gray-800 transition-all active:scale-95 shrink-0"
              >
                বন্ধ করুন
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default HealthTipsModal;

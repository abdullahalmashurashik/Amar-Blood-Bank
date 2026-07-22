import React, { useState } from 'react';
import { Search, X, Check, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface PhoneContact {
  name: string;
  phone: string;
  icon?: string;
}

interface ContactPickerModalProps {
  contacts: PhoneContact[];
  onSelect: (contact: PhoneContact) => void;
  onClose: () => void;
}

const ContactPickerModal: React.FC<ContactPickerModalProps> = ({ contacts, onSelect, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.phone.includes(searchTerm)
  );

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 pb-4 border-b border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-black text-gray-900">কন্টাক্ট লিস্ট</h3>
              <p className="text-xs font-bold text-gray-500">আপনার ফোন বুক থেকে রক্তদাতা নির্বাচন করুন</p>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X size={20} className="text-gray-400" />
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input 
              type="text"
              placeholder="নাম বা ফোন নম্বর দিয়ে খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none rounded-2xl text-sm focus:ring-2 focus:ring-red-100 outline-none font-bold"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {filteredContacts.length > 0 ? (
            <div className="flex flex-col gap-1">
              {filteredContacts.map((contact, idx) => (
                <button 
                  key={idx}
                  onClick={() => onSelect(contact)}
                  className="flex items-center gap-4 p-3 hover:bg-red-50/50 rounded-2xl transition-all group"
                >
                  <div className="relative w-12 h-12 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center overflow-hidden shrink-0 shadow-sm group-hover:border-red-100">
                    {contact.icon ? (
                      <img src={contact.icon} alt={contact.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-red-50 flex items-center justify-center text-red-500 font-black text-lg">
                        {contact.name.charAt(0) || 'U'}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-black text-gray-800 truncate">{contact.name || 'অজ্ঞাত নাম'}</p>
                    <p className="text-xs font-bold text-gray-400">{contact.phone}</p>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center group-hover:bg-red-600 group-hover:text-white transition-all">
                    <Check size={16} />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4 text-gray-300">
                <Search size={32} />
              </div>
              <p className="text-sm font-bold text-gray-500">কোনো কন্টাক্ট পাওয়া যায়নি</p>
            </div>
          )}
        </div>

        <div className="p-4 bg-gray-50 border-t border-gray-100">
          <p className="text-[10px] font-bold text-center text-gray-400">
            নির্বাচিত কন্টাক্টটি স্বয়ংক্রিয়ভাবে ফর্মে যুক্ত হয়ে যাবে।
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default ContactPickerModal;

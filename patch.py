import re

with open('src/App.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the phone block
content = content.replace('''                <a 
                  href={`tel:${donor.phone}`} 
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#32CD32] text-white rounded-xl text-[10px] sm:text-xs font-black shadow-sm active:scale-95 transition-all"
                >
                  <Phone size={12} /> কল করুন
                </a>''', '''                {donor.phone && (
                  <a 
                    href={`tel:${donor.phone}`} 
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#32CD32] text-white rounded-xl text-[10px] sm:text-xs font-black shadow-sm active:scale-95 transition-all"
                  >
                    <Phone size={12} /> কল করুন
                  </a>
                )}''')

# Replace the FB block
content = content.replace('''                <a 
                  href={donor.facebookURL || '#'} 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2] text-white rounded-xl text-[10px] sm:text-xs font-black shadow-sm active:scale-95 transition-all"
                >
                  <Facebook size={12} /> ফেসবুক আইডি দেখুন
                </a>''', '''                {donor.facebookURL && (
                  <a 
                    href={donor.facebookURL} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2] text-white rounded-xl text-[10px] sm:text-xs font-black shadow-sm active:scale-95 transition-all"
                  >
                    <Facebook size={12} /> ফেসবুক
                  </a>
                )}''')

# Replace address
content = content.replace('''              {[donor.area, donor.union, donor.upazila, donor.district, donor.division].filter(val => val && val.trim() !== '').join(', ') || 'ঠিকানা নেই'}''', '''              {(() => {
                const parts = [donor.area, donor.union, donor.upazila, donor.district, donor.division].filter(val => val && val.trim() !== '').map(s => s!.trim());
                const uniqueParts: string[] = [];
                for (const p of parts) {
                  const existingIdx = uniqueParts.findIndex(existing => existing === p || existing.includes(p) || p.includes(existing));
                  if (existingIdx === -1) {
                    uniqueParts.push(p);
                  } else {
                    if (p.length > uniqueParts[existingIdx].length) {
                      uniqueParts[existingIdx] = p;
                    }
                  }
                }
                return uniqueParts.join(', ') || 'ঠিকানা নেই';
              })()}''')

with open('src/App.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

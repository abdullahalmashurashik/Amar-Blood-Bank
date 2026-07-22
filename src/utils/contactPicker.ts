
/**
 * Utility to select contacts from the user's phonebook using the Contact Picker API.
 */
export async function selectMultipleContacts(): Promise<{ name: string; phone: string; icon?: string }[] | null> {
  const nav = navigator as any;
  
  if (!('contacts' in nav && 'select' in nav.contacts)) {
    alert('দুঃখিত, আপনার ব্রাউজারটি কন্টাক্ট পিকার (Contact Picker) সাপোর্ট করছে না। অনুগ্রহ করে ম্যানুয়ালি তথ্য প্রদান করুন।');
    return null;
  }

  if (window.self !== window.top) {
    alert('নিরাপত্তার কারণে প্রিভিউ উইন্ডোতে কন্টাক্ট পিকার কাজ করবে না। এটি ব্যবহার করতে অনুগ্রহ করে অ্যাপটি নতুন ট্যাবে (New Tab) ওপেন করুন।');
    return null;
  }

  try {
    const props = ['name', 'tel', 'icon'];
    const opts = { multiple: true };
    const contacts = await nav.contacts.select(props, opts);

    if (contacts && contacts.length > 0) {
      return contacts.map((c: any) => {
        let iconUrl = '';
        if (c.icon && c.icon.length > 0) {
          const blob = c.icon[0];
          iconUrl = URL.createObjectURL(blob);
        }
        return {
          name: c.name && c.name.length > 0 ? c.name[0] : '',
          phone: c.tel && c.tel.length > 0 ? c.tel[0].replace(/[^0-9+]/g, '') : '',
          icon: iconUrl
        };
      });
    }
  } catch (err: any) {
    console.error('Error selecting contacts:', err);
    if (err.name === 'SecurityError' || err.message.includes('top frame')) {
      alert('নিরাপত্তার কারণে এই ফিচারটি শুধুমাত্র মেইন উইন্ডোতে কাজ করে। অনুগ্রহ করে নতুন ট্যাবে ট্রাই করুন।');
    }
  }
  
  return null;
}

export async function selectFromContacts(): Promise<{ name: string; phone: string } | null> {
  const contacts = await selectMultipleContacts();
  if (contacts && contacts.length > 0) {
    return { name: contacts[0].name, phone: contacts[0].phone };
  }
  return null;
}

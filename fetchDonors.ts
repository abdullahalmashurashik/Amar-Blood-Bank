import { collection, getDocs } from 'firebase/firestore';
import { db } from './src/lib/firebase';

async function fetchDonors() {
  try {
    const donorsSnapshot = await getDocs(collection(db, 'donors'));
    const donors = donorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log(JSON.stringify(donors, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error fetching donors:', error);
    process.exit(1);
  }
}

fetchDonors();

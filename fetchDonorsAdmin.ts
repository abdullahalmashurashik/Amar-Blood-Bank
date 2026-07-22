import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp({
  credential: applicationDefault()
});

const db = getFirestore();

async function fetchDonors() {
  try {
    const snapshot = await db.collection('donors').get();
    const donors = snapshot.docs.map(doc => doc.data());
    console.log(JSON.stringify(donors, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error fetching donors:', error);
    process.exit(1);
  }
}

fetchDonors();

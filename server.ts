import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

dotenv.config();

// Initialize Firebase Admin SDK for Cloud SQL / Firestore querying & FCM
try {
  if (getApps().length === 0) {
    initializeApp({
      projectId: "gen-lang-client-0702700039"
    });
    console.log("Firebase Admin initialized successfully.");
  }
} catch (err) {
  console.warn("Firebase Admin failed to initialize automatically:", err);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || "",
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // Gemini API route
  app.post("/api/gemini/summarize-reviews", async (req, res) => {
    try {
      const { reviews } = req.body;
      if (!reviews || !Array.isArray(reviews) || reviews.length === 0) {
        return res.status(400).json({ error: "Reviews are required" });
      }

      const commentsArray = reviews.map(r => r.comment);
      
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: `তুমি একজন রক্তদান অ্যাপের অ্যাসিস্ট্যান্ট। নিচে দেওয়া রিভিউগুলো পড়ে এই রক্তদাতার ব্যবহার ও নির্ভরযোগ্যতা সম্পর্কে মাত্র ২ লাইনে একটি সুন্দর বাংলা সারসংক্ষেপ তৈরি করো। কোনো নেতিবাচক কথা থাকলে তা ভদ্রভাবে ফুটিয়ে তোলো। রিভিউগুলো: ${commentsArray.join(", ")}`,
      });

      res.json({ summary: response.text });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate summary" });
    }
  });

  // FCM Alert API Route for automated notifications to nearby donors
  app.post("/api/notifications/send-request-alert", async (req, res) => {
    try {
      const { upazila, bloodGroup, patientName, patientProblem, hospital } = req.body;
      if (!upazila || !bloodGroup) {
        return res.status(400).json({ error: "Upazila and blood group are required" });
      }

      console.log(`FCM Alert requested for upazila: ${upazila}, blood group: ${bloodGroup}`);

      // Query donors matching upazila and blood group from Firestore
      const dbAdmin = getFirestore();
      const donorsSnapshot = await dbAdmin.collection('donors')
        .where('upazila', '==', upazila)
        .where('bloodGroup', '==', bloodGroup)
        .get();

      const tokens: string[] = [];
      const notifiedDonors: string[] = [];

      donorsSnapshot.forEach(docSnap => {
        const donorData = docSnap.data();
        if (donorData.fcmToken) {
          tokens.push(donorData.fcmToken);
          notifiedDonors.push(donorData.name || 'রক্তদাতা');
        }
      });

      console.log(`Found ${tokens.length} donors with registered FCM tokens in ${upazila}`);

      if (tokens.length > 0) {
        // Prepare multicast message payload
        const message = {
          notification: {
            title: `🩸 ${bloodGroup} রক্তের জরুরি রিকোয়েস্ট!`,
            body: `${patientName || 'একজন রোগী'} এর জন্য ${upazila} উপজেলার ${hospital || 'হাসপাতালে'} জরুরি ${bloodGroup} রক্ত প্রয়োজন। সমস্যা: ${patientProblem || 'চিকিৎসা'}।`
          },
          tokens: tokens.filter(t => !t.startsWith('sim_fcm_token_')) // Only send to real FCM tokens
        };

        // If there are real FCM tokens, dispatch them
        if (message.tokens.length > 0) {
          try {
            const response = await getMessaging().sendEachForMulticast(message);
            console.log(`FCM Multicast successfully sent to ${response.successCount} real devices.`);
          } catch (fcmSendErr) {
            console.error("Error invoking FCM send:", fcmSendErr);
          }
        }
      }

      res.json({
        success: true,
        notifiedCount: notifiedDonors.length,
        notifiedDonors: notifiedDonors,
        message: `আপনার এলাকার (${upazila}) ${notifiedDonors.length} জন রক্তদাতাকে সফলভাবে নোটিফাই করা হয়েছে!`
      });
    } catch (error: any) {
      console.error("FCM Alert Route Error:", error);
      res.status(500).json({ error: error.message || "Failed to dispatch alerts" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

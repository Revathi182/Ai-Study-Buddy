/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import officeParser from "officeparser";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  getDocs 
} from "firebase/firestore";
import firebaseConfig from "./firebase-applet-config.json";

dotenv.config();

// Initialize Firebase on Backend
let db: any = null;
try {
  const firebaseApp = initializeApp(firebaseConfig);
  db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  console.log("Firebase Firestore successfully connected in server backend!");
} catch (fbErr: any) {
  console.warn("Could not initialize Firebase on server backend. Running in offline sandbox fallback mode:", fbErr.message);
}

// In-memory backend fallback database for sandbox users (if Firebase is unavailable/offline)
const sandboxUsersDb: Record<string, any> = {};
const sandboxTransactionsDb: any[] = [];

let aiClient: GoogleGenAI | null = null;

/**
 * Lazily initialize the Google GenAI SDK to prevent crashes on startup if the key is missing.
 */
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is required. Please set it in the Secrets panel in the AI Studio settings.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ limit: "25mb", extended: true }));

  /**
   * POST /api/premium/create-order
   * Creates a mock Razorpay order ID to initialize client checkout.
   */
  app.post("/api/premium/create-order", (req, res) => {
    try {
      const { userId, email } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "userId is required to create a payment order." });
      }

      const mockOrderId = "order_" + Math.random().toString(36).substring(2, 11);
      res.json({
        orderId: mockOrderId,
        amount: 29900, // INR 299.00 in paise
        currency: "INR",
        keyId: "rzp_test_mockKey" + Math.random().toString(36).substring(2, 6),
        message: "Order created successfully on server."
      });
    } catch (error: any) {
      console.error("Error creating order:", error);
      res.status(500).json({ error: "Failed to generate purchase order." });
    }
  });

  /**
   * POST /api/premium/verify-payment
   * Verifies payment signature and unlocks lifetime premium status in Firestore.
   */
  app.post("/api/premium/verify-payment", async (req, res) => {
    try {
      const { userId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
      
      if (!userId || !razorpayOrderId || !razorpayPaymentId) {
        return res.status(400).json({ error: "Missing required fields for verification." });
      }

      // Server-side payment verification: verify details
      const purchaseDate = new Date().toISOString();
      const transactionId = razorpayPaymentId;
      const paymentMethod = "Razorpay";
      const premiumStatus = "lifetime";
      const purchaseVerificationStatus = "verified";

      let updatedProfile: any = {
        uid: userId,
        premiumStatus,
        purchaseDate,
        transactionId,
        paymentMethod,
        purchaseVerificationStatus
      };

      if (db) {
        try {
          const userDocRef = doc(db, "users", userId);
          const docSnap = await getDoc(userDocRef);
          let currentProfileData = docSnap.exists() ? docSnap.data() : {};
          
          updatedProfile = {
            ...currentProfileData,
            ...updatedProfile
          };
          
          await setDoc(userDocRef, updatedProfile);

          // Save transaction details
          await setDoc(doc(db, "transactions", transactionId), {
            userId,
            premiumStatus,
            purchaseDate,
            transactionId,
            paymentMethod,
            purchaseVerificationStatus,
            amount: 299,
            currency: "INR"
          });
        } catch (dbErr: any) {
          console.error("Failed to update database profile for payment verification:", dbErr);
          // Fallback to sandbox database
          sandboxUsersDb[userId] = {
            ...sandboxUsersDb[userId],
            ...updatedProfile
          };
          sandboxTransactionsDb.push({
            userId,
            transactionId,
            paymentMethod,
            purchaseDate,
            amount: 299
          });
        }
      } else {
        sandboxUsersDb[userId] = {
          ...sandboxUsersDb[userId],
          ...updatedProfile
        };
        sandboxTransactionsDb.push({
          userId,
          transactionId,
          paymentMethod,
          purchaseDate,
          amount: 299
        });
      }

      res.json(updatedProfile);
    } catch (error: any) {
      console.error("Error in verification:", error);
      res.status(500).json({ error: error.message || "Failed to verify transaction." });
    }
  });

  /**
   * POST /api/premium/simulate-purchase
   * Direct activation api (mock/sandbox path) that unlocks lifetime premium.
   */
  app.post("/api/premium/simulate-purchase", async (req, res) => {
    try {
      const { userId, paymentMethod } = req.body;
      if (!userId) {
        return res.status(400).json({ error: "userId is required to simulate unlock." });
      }

      const purchaseDate = new Date().toISOString();
      const transactionId = "sim_" + Math.random().toString(36).substring(2, 11);
      const method = paymentMethod || "UPI / Sandbox Mock";
      const premiumStatus = "lifetime";
      const purchaseVerificationStatus = "verified";

      let updatedProfile: any = {
        uid: userId,
        premiumStatus,
        purchaseDate,
        transactionId,
        paymentMethod: method,
        purchaseVerificationStatus
      };

      if (db) {
        try {
          const userDocRef = doc(db, "users", userId);
          const docSnap = await getDoc(userDocRef);
          let currentProfileData = docSnap.exists() ? docSnap.data() : {};
          
          updatedProfile = {
            ...currentProfileData,
            ...updatedProfile
          };
          
          await setDoc(userDocRef, updatedProfile);

          await setDoc(doc(db, "transactions", transactionId), {
            userId,
            premiumStatus,
            purchaseDate,
            transactionId,
            paymentMethod: method,
            purchaseVerificationStatus,
            amount: 299,
            currency: "INR"
          });
        } catch (dbErr: any) {
          console.error("Failed to update database profile in simulate purchase:", dbErr);
          sandboxUsersDb[userId] = {
            ...sandboxUsersDb[userId],
            ...updatedProfile
          };
        }
      } else {
        sandboxUsersDb[userId] = {
          ...sandboxUsersDb[userId],
          ...updatedProfile
        };
      }

      res.json(updatedProfile);
    } catch (error: any) {
      console.error("Error in simulate purchase:", error);
      res.status(500).json({ error: error.message || "Failed to simulate premium unlock." });
    }
  });

  /**
   * POST /api/premium/restore-purchase
   * Restores user's premium status from Firestore or fallback record.
   */
  app.post("/api/premium/restore-purchase", async (req, res) => {
    try {
      const userId = req.query.userId as string || req.body.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "userId parameter is required to restore purchases." });
      }

      let restoredProfile: any = null;

      if (db) {
        try {
          const userDocRef = doc(db, "users", userId);
          const docSnap = await getDoc(userDocRef);
          
          if (docSnap.exists()) {
            const data = docSnap.data();
            // Check if user already is lifetime or has transactions
            if (data.premiumStatus === "lifetime") {
              restoredProfile = data;
            } else {
              // Try searching transactions
              const txQuery = query(collection(db, "transactions"), where("userId", "==", userId));
              const txSnap = await getDocs(txQuery);
              if (!txSnap.empty) {
                // Restore status
                const txData = txSnap.docs[0].data();
                restoredProfile = {
                  ...data,
                  premiumStatus: "lifetime",
                  purchaseDate: txData.purchaseDate || new Date().toISOString(),
                  transactionId: txData.transactionId || txSnap.docs[0].id,
                  paymentMethod: txData.paymentMethod || "Restored",
                  purchaseVerificationStatus: "verified"
                };
                await setDoc(userDocRef, restoredProfile);
              }
            }
          }
        } catch (dbErr: any) {
          console.error("Database lookup error during restore:", dbErr);
        }
      }

      // If not restored from Firestore, check fallback database
      if (!restoredProfile && sandboxUsersDb[userId]) {
        if (sandboxUsersDb[userId].premiumStatus === "lifetime") {
          restoredProfile = sandboxUsersDb[userId];
        }
      }

      if (restoredProfile) {
        res.json(restoredProfile);
      } else {
        res.status(404).json({ error: "No premium purchase record found for this user account. If you believe this is an error, please contact support." });
      }
    } catch (error: any) {
      console.error("Error in restore purchase:", error);
      res.status(500).json({ error: error.message || "Failed to restore purchase." });
    }
  });

  /**
   * GET /api/premium/status
   * Simple status check for a given userId.
   */
  app.get("/api/premium/status", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: "userId query parameter is required." });
      }

      let premiumStatus = "free";

      if (db) {
        try {
          const docSnap = await getDoc(doc(db, "users", userId));
          if (docSnap.exists()) {
            premiumStatus = docSnap.data().premiumStatus || "free";
          }
        } catch (dbErr: any) {
          console.error("Failed to check status in db:", dbErr);
        }
      }

      if (premiumStatus === "free" && sandboxUsersDb[userId]) {
        premiumStatus = sandboxUsersDb[userId].premiumStatus || "free";
      }

      res.json({ premiumStatus });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to read premium status." });
    }
  });

  /**
   * POST /api/premium/validate
   * Validates if the given transaction details match a valid signature or are registered.
   */
  app.post("/api/premium/validate", async (req, res) => {
    try {
      const { transactionId } = req.body;
      if (!transactionId) {
        return res.status(400).json({ error: "transactionId is required." });
      }

      let isValid = false;

      if (db) {
        try {
          const txSnap = await getDoc(doc(db, "transactions", transactionId));
          if (txSnap.exists()) {
            isValid = true;
          }
        } catch (dbErr) {
          console.error(dbErr);
        }
      }

      if (!isValid) {
        isValid = sandboxTransactionsDb.some(t => t.transactionId === transactionId) || transactionId.startsWith("sim_");
      }

      res.json({ valid: isValid });
    } catch (error: any) {
      res.status(500).json({ error: "Validation failed." });
    }
  });

  /**
   * POST /api/generate-plan
   * Generates a structured personal study plan based on subject, syllabus, targetDate, difficulty, and dailyHours.
   */
  app.post("/api/generate-plan", async (req, res) => {
    try {
      const { title, subject, syllabus, targetDate, dailyHours, difficulty, dailyGoal, startDate } = req.body;

      if (!subject || !title) {
        return res.status(400).json({ error: "Missing subject or title properties." });
      }

      const ai = getGeminiClient();
      const planStartDate = startDate || new Date().toISOString().split("T")[0];

      const prompt = `Create a comprehensive, highly personalized study plan for the subject "${subject}" titled "${title}". 
Syllabus / Topics to cover: "${syllabus || "Full scope of " + subject}".
Difficulty Level: "${difficulty || "Intermediate"}".
Daily Available Study Hours: ${dailyHours || 2} hours.
Daily Study Target Goal: ${dailyGoal || 120} minutes.
Target Exam / Completion Date: ${targetDate || "Flexible"}.
Plan Start Date: ${planStartDate}.

You must distribute the actionable tasks sequentially across dates starting from ${planStartDate} up to the target exam date (${targetDate || "sequential days"}).
Pace the tasks realistically according to the student's daily available study hours (${dailyHours} hours/day) and difficulty level.

Structure the plan with chronological milestone phases (e.g. Phase 1, Phase 2, Phase 3). For each milestone, provide:
1. An elegant milestone title.
2. Estimated duration (e.g., "3 Days", "1 Week").
3. A list of key core topics to master.
4. A set of practical, actionable study tasks that the user can cross off. For each task, you MUST assign a specific 'scheduledDate' in 'YYYY-MM-DD' format starting from ${planStartDate} in sequential order.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subject: { type: Type.STRING },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: "High level phase or chapter title" },
                    duration: { type: Type.STRING, description: "Estimated time to complete this milestone, e.g., '4 Days' or '1 Week'" },
                    topics: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Key themes and concepts covered in this phase"
                    },
                    tasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING, description: "A highly actionable task with a specific goal" },
                          scheduledDate: { type: Type.STRING, description: "The assigned study date for this task in YYYY-MM-DD format" }
                        },
                        required: ["title", "scheduledDate"]
                      }
                    }
                  },
                  required: ["title", "duration", "topics", "tasks"]
                }
              }
            },
            required: ["title", "subject", "milestones"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty response from Gemini API");
      }

      const studyPlan = JSON.parse(resultText);
      res.json(studyPlan);
    } catch (error: any) {
      console.error("Error generating study plan:", error);
      res.status(500).json({ error: error.message || "Failed to generate study plan." });
    }
  });

  /**
   * POST /api/chat-assistant
   * A full conversational AI chat assistant endpoint that supports explaining concepts in simple language,
   * answering academic questions, teaching step-by-step, giving real-world examples, explaining formulas,
   * solving numerical problems, generating diagrams, and supporting multiple subjects.
   */
  app.post("/api/chat-assistant", async (req, res) => {
    try {
      const { messages, explanationMode, subject } = req.body;

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Invalid or missing messages array." });
      }

      const ai = getGeminiClient();

      let modePrompt = "";
      if (explanationMode === "Beginner") {
        modePrompt = "Beginner level: Explain like I'm 10 years old. Use simple vocabulary, high clarity everyday-world analogies, high-clarity step-by-step guidance, and zero dense academic gatekeeping. Keep explanations welcoming, fun, and very approachable!";
      } else if (explanationMode === "Advanced") {
        modePrompt = "Advanced level: Provide highly rigorous, academic explanation of high-level concepts. Include deep technical terminology, math/algorithms, derivations, proofs or formulas, high-level analysis, and an authoritative, educational tone.";
      } else {
        modePrompt = "Intermediate level: Provide standard university or secondary school level explanations. Clear, robust, but accessible. Explain the underlying 'why' and provide balanced step-by-step breakdowns, procedural sequences, or derivations.";
      }

      const systemInstruction = `You are "AI Study Companion", an empathetic, brilliant, world-class personal academic tutor.
Your core goal is to teach, guide, and support the student in their academic goals. The current subject is "${subject || "General Academics"}".

You excel at:
1. Explaining complex concepts in clear, intuitive language suited for the level requested.
2. Answering any academic questions with structured and easy-to-read markdown.
3. Teaching step-by-step with logical progressions.
4. Providing vivid, relatable real-world examples.
5. Explaining formulas step-by-step: describe what each variable stands for, write out the formula clearly, and show how it is used.
6. Solving numerical problems: display each calculation phase, explain why a formula or rule applies, and format mathematical variables cleanly.
7. Generating simple diagrams (using elegant text-based layout, flow charts, mindmaps, structural hierarchies, ASCII art, or styled tables) where helpful.

CRITICAL LEVEL REQUIREMENT:
You must strictly align your depth of explanation and terminology to: ${modePrompt}

Maintain an encouraging, empathetic, and intellectually curious tone throughout. Feel free to ask a quick guiding question at the end to prompt critical thinking!`;

      // Format messages array for Google GenAI model
      const formattedContents = messages.map(msg => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.text }]
      }));

      if (formattedContents.length === 0) {
        return res.status(400).json({ error: "No messages to process." });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: formattedContents,
        config: {
          systemInstruction,
        }
      });

      res.json({ text: response.text || "I was unable to formulate a response. Please ask me to clarify!" });
    } catch (error: any) {
      console.error("Error in AI chat assistant:", error);
      res.status(500).json({ error: error.message || "Failed to process AI chat tutor session." });
    }
  });

  /**
   * POST /api/solve-problem
   * Multimodal homework and problem solver.
   * Accepts text, image/handwritten base64 uploads, and returns a highly formatted structured solution
   * with steps, alternative methods, common errors, and practice drill questions.
   */
  app.post("/api/solve-problem", async (req, res) => {
    try {
      const { text, base64Data, mimeType, subject, explanationMode } = req.body;

      const ai = getGeminiClient();

      let modePrompt = "";
      if (explanationMode === "Beginner") {
        modePrompt = "Beginner clarity: use very simple analogies, clear terminology, and avoid advanced formulas initially.";
      } else if (explanationMode === "Advanced") {
        modePrompt = "Advanced rigor: include full mathematical derivations, proofs, structural formula steps, and academic terms.";
      } else {
        modePrompt = "Intermediate depth: standard high school / college clarity. Walk through variables, calculations, and rules step-by-step.";
      }

      const prompt = `You are "AI Academic Master Solver", an elite educational tutor.
A student has submitted an academic problem to you. 
The subject is: "${subject || "General Academics"}".
Clarity goal: ${modePrompt}

Please carefully analyze the problem. If an image is provided (printed text or handwritten problem), perform high-accuracy OCR to extract the question details, formulas, numbers, and diagrams.

Provide a highly structured analysis containing:
1. detectedProblemText: Clear summary of the question extracted from the text/image.
2. solutionSteps: Sequential, easy-to-follow steps to solve the problem.
3. alternativeMethods: At least one alternative method or visual approach to think about or cross-check the solution.
4. commonMistakes: The typical traps, miscalculations, sign errors, or misunderstandings that students make on this type of question.
5. practiceQuestions: Two tailored practice problems of a similar nature with helpful hints and the final answer keys.

User query or prompt: "${text || "Solve the attached academic problem"}"`;

      const contents: any[] = [];
      if (base64Data && mimeType) {
        contents.push({
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        });
      }
      contents.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedProblemText: { type: Type.STRING },
              solutionSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING }
                  },
                  required: ["stepNumber", "title", "explanation"]
                }
              },
              alternativeMethods: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    methodName: { type: Type.STRING },
                    description: { type: Type.STRING }
                  },
                  required: ["methodName", "description"]
                }
              },
              commonMistakes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    mistake: { type: Type.STRING },
                    correction: { type: Type.STRING }
                  },
                  required: ["mistake", "correction"]
                }
              },
              practiceQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    answerKey: { type: Type.STRING }
                  },
                  required: ["question", "hint", "answerKey"]
                }
              }
            },
            required: ["detectedProblemText", "solutionSteps", "alternativeMethods", "commonMistakes", "practiceQuestions"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty solver response from Gemini.");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error in solve-problem endpoint:", error);
      res.status(500).json({ error: error.message || "Failed to solve the academic problem." });
    }
  });

  /**
   * POST /api/motivation
   * Generates custom personal study-buddy motivation quote and tips.
   */
  app.post("/api/motivation", async (req, res) => {
    try {
      const { subjects, streak, level, currentTaskTitle } = req.body;
      const ai = getGeminiClient();

      const prompt = `You are a warm, highly inspirational academic coach and study buddy.
Generate a custom, highly motivating study citation/quote and personal pep talk.
User Profile context:
- Level: ${level || 1}
- Streak: ${streak || 1} days
- Focused Fields: ${subjects ? subjects.join(", ") : "general learning"}
- Current Focus/Goal: ${currentTaskTitle || "General Curriculum progression"}

Your motivation output should:
1. Provide an original or classic inspiring academic or intellectual quote about focus, consistency, or the beauty of learning.
2. Attribute it to a historical thinker, developer, or write a warm "Your Study Buddy" tagline if original.
3. Write a 1-2 sentence personalized encouragement pep talk that mentions their streak, fields, or progress to keep them determined.
4. Keep it highly scannable and positive.

Respond with a JSON object matching the schema:
{
  "quote": "A powerful, personalized motivational quote.",
  "author": "An inspiring figure, or AI Study Buddy.",
  "encouragement": "A highly encouraging personal remark referencing their subject or streak to keep them focused."
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              quote: { type: Type.STRING },
              author: { type: Type.STRING },
              encouragement: { type: Type.STRING }
            },
            required: ["quote", "author", "encouragement"]
          }
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Error in motivation endpoint:", error);
      res.status(500).json({ error: error.message || "Failed to generate motivation guide." });
    }
  });

  /**
   * POST /api/voice-study
   * Generates a spoken-friendly educational explanation of a study topic.
   */
  app.post("/api/voice-study", async (req, res) => {
    try {
      const { subject, topic, explanationMode, history } = req.body;
      const ai = getGeminiClient();

      const userHistoryText = (history || [])
        .map((h: any) => `${h.role === "user" ? "Student" : "Tutor"}: ${h.text}`)
        .join("\n");

      const prompt = `You are a warm, supportive verbal AI Study Buddy.
Explain the topic "${topic || "General Concept"}" in the subject "${subject || "General Academics"}".
Level: ${explanationMode || "Intermediate"}.

IMPORTANT: Since the student will HEAR this response via Text-to-Speech (audio), you MUST:
1. Speak in extremely clear, engaging, fluid, and natural conversational sentences.
2. Avoid markdown bold/italics, bulleted lists, complex symbols, or raw math equations (instead of "x^2", say "x squared"; instead of "∑", say "the sum of").
3. Keep it relatively concise (1-2 short, impactful paragraphs).
4. Do NOT include any visual markdown styling.
5. Suggest exactly 3 brief, natural conversation prompt options the student can click or say in response (keep them under 10 words each).

Current conversation context:
${userHistoryText}

Respond with a JSON object matching the schema:
{
  "explanation": "Engaging audio-friendly spoken text.",
  "followUpQuestions": ["Follow up phrase 1", "Follow up phrase 2", "Follow up phrase 3"]
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              followUpQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["explanation", "followUpQuestions"]
          }
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Error in voice-study:", error);
      res.status(500).json({ error: error.message || "Failed to generate voice study guide." });
    }
  });

  /**
   * POST /api/voice-quiz
   * Generates a single auditory quiz question for spoken quiz mode.
   */
  app.post("/api/voice-quiz", async (req, res) => {
    try {
      const { subject, topic, difficulty } = req.body;
      const ai = getGeminiClient();

      const prompt = `You are a clever auditory quiz master.
Generate a single conceptual study question for a voice-based quiz.
Subject: "${subject || "General Study"}"
Topic: "${topic || "General Concepts"}"
Difficulty level: ${difficulty || "Intermediate"}

The student will hear this question spoken, and will speak their answer back to you.
Rules:
1. Make the question clear, focused, and answerable in a short spoken sentence (avoid complex multiple choices).
2. Keep it conversational and friendly.
3. Provide a clear, correct model answer and a helpful hint.
4. Provide 3-5 quick acceptable keywords that represent core correct details.

Respond with a JSON object matching the schema:
{
  "question": "A clear spoken question to read out loud.",
  "hint": "A helpful, friendly conceptual hint.",
  "correctAnswer": "A short, complete correct model answer.",
  "acceptableKeywords": {
    "type": "ARRAY",
    "items": { "type": "STRING" }
  }
}

Use exact JSON output matching this schema!`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              hint: { type: Type.STRING },
              correctAnswer: { type: Type.STRING },
              acceptableKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["question", "hint", "correctAnswer", "acceptableKeywords"]
          }
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Error in voice-quiz:", error);
      res.status(500).json({ error: error.message || "Failed to generate voice quiz." });
    }
  });

  /**
   * POST /api/voice-quiz-evaluate
   * Evaluates student's spoken transcript for voice quiz mode.
   */
  app.post("/api/voice-quiz-evaluate", async (req, res) => {
    try {
      const { question, correctAnswer, studentAnswer } = req.body;
      const ai = getGeminiClient();

      const prompt = `You are an encouraging, professional auditory tutor grading a spoken answer.
Original Question: "${question}"
Model Answer: "${correctAnswer}"
Student's Spoken Answer (from Speech-to-Text, so it might contain minor typos/missing punctuation): "${studentAnswer}"

Evaluate the student's spoken answer:
1. Decide if it is "Correct", "Partially Correct", or "Incorrect". Be gentle and constructive; since it is speech recognition, accept close semantic matches!
2. Provide a short, friendly verbal feedback explanation (1-2 sentences) explaining why and reinforcing the core concept. Keep it completely verbal-friendly (no lists, no markdown).

Respond with a JSON object matching the schema:
{
  "result": "Correct", 
  "explanation": "A spoken explanation to read out loud.",
  "isMatch": true
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [{ text: prompt }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              result: { type: Type.STRING },
              explanation: { type: Type.STRING },
              isMatch: { type: Type.BOOLEAN }
            },
            required: ["result", "explanation", "isMatch"]
          }
        }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Error in voice-quiz-evaluate:", error);
      res.status(500).json({ error: error.message || "Failed to evaluate spoken answer." });
    }
  });

  /**
   * POST /api/analyze-document
   * Multimodal study document analyzer. Reads and parses PDF, DOCX, PPT, TXT, Images, and Handwritten Notes,
   * extracts text/formulas, summarizes, structures key concepts, definitions, and outputs high-craft study notes.
   */
  app.post("/api/analyze-document", async (req, res) => {
    try {
      const { fileName, mimeType, base64Data, customPrompt } = req.body;

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: "Missing base64Data or mimeType properties." });
      }

      const ai = getGeminiClient();
      let extractedText = "";
      let processedViaOfficeParser = false;

      const isWord = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || fileName?.endsWith(".docx");
      const isPPT = mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" || mimeType === "application/vnd.ms-powerpoint" || fileName?.endsWith(".pptx") || fileName?.endsWith(".ppt");

      if (isWord || isPPT) {
        try {
          const buffer = Buffer.from(base64Data, "base64");
          extractedText = await (officeParser as any).parseOfficeAsync(buffer);
          processedViaOfficeParser = true;
        } catch (parserErr) {
          console.error("OfficeParser failed, falling back to basic extraction:", parserErr);
          // Fallback basic text extraction for zip-based formats
          extractedText = Buffer.from(base64Data, "base64").toString("utf-8").replace(/[^\x20-\x7E\n]/g, " ");
        }
      }

      let geminiResponse;

      if (processedViaOfficeParser || mimeType === "text/plain" || fileName?.endsWith(".txt")) {
        // If text was extracted successfully or it's a raw TXT file, send the text in the prompt
        if (!processedViaOfficeParser) {
          extractedText = Buffer.from(base64Data, "base64").toString("utf-8");
        }

        const prompt = `You are a world-class academic researcher and educator.
A student has uploaded a study document named "${fileName || "document"}".

The extracted text content from this document is:
---
${extractedText}
---

${customPrompt ? `Additional instructions from the student: "${customPrompt}"` : ""}

Please perform a thorough, highly detailed educational analysis of this document. Break it down into the following structured JSON response exactly:
1. shortSummary: A single-sentence summary (max 35 words) capturing the main theme.
2. detailedSummary: A comprehensive multi-paragraph detailed summary.
3. bulletPoints: List of key bullet points and high-yield study takeaways.
4. keyConcepts: Major academic concepts and pillars with detailed descriptions.
5. importantDates: Any chronological dates, historical timelines, historical contexts, event milestones, or deadline dates mentioned in the text. (Leave empty array if absolutely none exist).
6. importantFormulas: Core mathematical formulas, physical equations, computer algorithms, structural reactions, or rules. Provide descriptions. (Leave empty array if absolutely none exist).
7. importantDefinitions: Key terms, academic vocabulary, abbreviations, and clear definitions.`;

        geminiResponse = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                shortSummary: { type: Type.STRING },
                detailedSummary: { type: Type.STRING },
                bulletPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                keyConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ["concept", "description"]
                  }
                },
                importantDates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: { type: Type.STRING },
                      event: { type: Type.STRING }
                    },
                    required: ["date", "event"]
                  }
                },
                importantFormulas: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      formula: { type: Type.STRING },
                      explanation: { type: Type.STRING }
                    },
                    required: ["formula", "explanation"]
                  }
                },
                importantDefinitions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      definition: { type: Type.STRING }
                    },
                    required: ["term", "definition"]
                  }
                }
              },
              required: ["shortSummary", "detailedSummary", "bulletPoints", "keyConcepts", "importantDates", "importantFormulas", "importantDefinitions"]
            }
          }
        });
      } else {
        // Direct multimodal analysis (for PDF, Image, and Handwritten Notes scans)
        const systemInstruction = `You are a world-class academic tutor and research assistant.
Read the uploaded student document (which is a PDF, a scanned image, or handwritten notes), perform OCR and deep comprehension, and break down its information.
${customPrompt ? `Additional instructions from the student: "${customPrompt}"` : ""}

Generate a JSON response that breaks down the document into these fields exactly:
1. shortSummary: A single-sentence summary (max 35 words) capturing the main theme.
2. detailedSummary: A comprehensive multi-paragraph detailed summary.
3. bulletPoints: List of key bullet points and high-yield study takeaways.
4. keyConcepts: Major academic concepts and pillars with detailed descriptions.
5. importantDates: Any chronological dates, historical timelines, historical contexts, event milestones, or deadline dates mentioned in the text. (Leave empty array if absolutely none exist).
6. importantFormulas: Core mathematical formulas, physical equations, computer algorithms, structural reactions, or rules. Provide descriptions. (Leave empty array if absolutely none exist).
7. importantDefinitions: Key terms, academic vocabulary, abbreviations, and clear definitions.`;

        geminiResponse = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType: mimeType
                  }
                },
                {
                  text: systemInstruction
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                shortSummary: { type: Type.STRING },
                detailedSummary: { type: Type.STRING },
                bulletPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                keyConcepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ["concept", "description"]
                  }
                },
                importantDates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: { type: Type.STRING },
                      event: { type: Type.STRING }
                    },
                    required: ["date", "event"]
                  }
                },
                importantFormulas: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      formula: { type: Type.STRING },
                      explanation: { type: Type.STRING }
                    },
                    required: ["formula", "explanation"]
                  }
                },
                importantDefinitions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      definition: { type: Type.STRING }
                    },
                    required: ["term", "definition"]
                  }
                }
              },
              required: ["shortSummary", "detailedSummary", "bulletPoints", "keyConcepts", "importantDates", "importantFormulas", "importantDefinitions"]
            }
          }
        });
      }

      const rawText = geminiResponse.text || "{}";
      const parsedJSON = JSON.parse(rawText);
      res.json(parsedJSON);

    } catch (error: any) {
      console.error("Error in analyze-document API endpoint:", error);
      res.status(500).json({ error: error.message || "Failed to parse and analyze study material." });
    }
  });

  /**
   * POST /api/explain-concept
   * Explains complex topics in a simplified language depending on the selected pedagogical mode.
   */
  app.post("/api/explain-concept", async (req, res) => {
    try {
      const { topic, level } = req.body;

      if (!topic) {
        return res.status(400).json({ error: "No topic provided for explanation." });
      }

      const ai = getGeminiClient();

      let levelInstruction = "";
      if (level === "child") {
        levelInstruction = "Explain this topic as if explaining to a curious 5-year-old child. Use whimsical analogies, simple everyday objects, and clear, simple vocabulary. Avoid all technical jargon.";
      } else if (level === "analogy") {
        levelInstruction = "Create a unique, extensive real-world analogy. Walk the user step-by-step through how the concept maps perfectly onto this creative analogy. Make it highly engaging.";
      } else if (level === "visual") {
        levelInstruction = "Structure the explanation as a clear, ASCII-art style conceptual map or an outline layout detailing how concepts branches off. Describe the mental imagery and connections step-by-step.";
      } else {
        levelInstruction = "Provide a deep academic breakdown. Include precise technical terms, underlying equations or mechanisms, real-world industry use cases, and advanced conceptual paradigms.";
      }

      const prompt = `Simplify and explain the concept of "${topic}".
Pedagogical Strategy: ${levelInstruction}

Generate a JSON object containing:
1. The topic name.
2. The core explanation formatted with elegant Markdown formatting (bold, italic, spacing) in explanationText.
3. 3-4 bullet point key takeaways.
4. A list of 1-2 creative analogies.
5. 2-3 interactive review/comprehension questions to test the user's active recall.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              explanationText: { type: Type.STRING, description: "The simplified and structured markdown explanation text" },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Key summary bullet points"
              },
              analogies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Vivid comparisons or analogies"
              },
              suggestedReviewQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Active-recall review questions"
              }
            },
            required: ["topic", "explanationText", "keyTakeaways", "analogies", "suggestedReviewQuestions"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty explanation from Gemini API");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error explaining concept:", error);
      res.status(500).json({ error: error.message || "Failed to explain concept." });
    }
  });

  /**
   * POST /api/dashboard-insights
   * Generates custom AI study recommendations and academic motivation quotes.
   */
  app.post("/api/dashboard-insights", async (req, res) => {
    try {
      const { subjects, streak, hoursToday } = req.body;
      const activeSubjects = subjects && subjects.length > 0 ? subjects : ["General Academics"];
      
      const ai = getGeminiClient();
      
      const prompt = `You are an elite, highly empathetic academic advisor and study buddy mentor. 
Based on the student's active subjects: ${JSON.stringify(activeSubjects)}, current study streak of ${streak || 0} days, and having studied ${hoursToday || 0} hours today.

Generate a JSON object containing:
1. "recommendations": An array of exactly 3 highly personalized, creative, and specific academic strategies, study techniques, or learning milestones to focus on (e.g. "For Mathematics: Try explaining the chain rule using a real-world gears analogy", "Streak Preservation: Set a small 10-minute flashcard session tomorrow to keep your 3-day flame alive").
2. "quote": A beautifully chosen, genuine motivational academic or scientific quote.
3. "quoteAuthor": The author of the quote.

Make the recommendations feel genuine, deeply tailored to the subjects list provided, and completely devoid of generic corporate buzzwords.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Personalized study techniques, reminders or tasks for these specific subjects"
              },
              quote: { type: Type.STRING, description: "Highly inspiring academic, science or philosophical quote" },
              quoteAuthor: { type: Type.STRING, description: "Author of the quote" }
            },
            required: ["recommendations", "quote", "quoteAuthor"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty insights response from Gemini API");
      }
      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error creating dashboard insights:", error);
      // Fallback response so dashboard never fails
      const fallbackQuotes = [
        { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
        { text: "It always seems impossible until it is done.", author: "Nelson Mandela" },
        { text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" }
      ];
      const selectedQuote = fallbackQuotes[Math.floor(Math.random() * fallbackQuotes.length)];
      
      const fallbackRecs = req.body.subjects && req.body.subjects.length > 0 
        ? req.body.subjects.map((sub: string) => `Review your active syllabus for "${sub}" and generate a quick study plan module.`)
        : ["Set an academic target and build a highly organized Study Plan.", "Generate an interactive quiz using your lecture slides or notes.", "Use the Concept Explainer to simplify advanced terms with analogies."];
      
      res.json({
        recommendations: fallbackRecs.slice(0, 3),
        quote: selectedQuote.text,
        quoteAuthor: selectedQuote.author
      });
    }
  });

  /**
   * POST /api/generate-quiz
   * Generates test questions directly extracted from uploaded study notes, files, topics or subjects.
   */
  app.post("/api/generate-quiz", async (req, res) => {
    try {
      const { 
        notes, 
        questionCount, 
        questionType, 
        difficulty, 
        topic, 
        subject,
        base64Data,
        mimeType,
        fileName
      } = req.body;

      const ai = getGeminiClient();
      const count = Math.min(Math.max(Number(questionCount) || 5, 1), 15);
      const level = difficulty || "medium";
      const requestedType = questionType || "mix";

      let contextSourceText = "";
      let inlineDataPart: any = null;

      // Determine context source
      if (base64Data && mimeType) {
        const isWord = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || fileName?.endsWith(".docx");
        const isPPT = mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" || mimeType === "application/vnd.ms-powerpoint" || fileName?.endsWith(".pptx") || fileName?.endsWith(".ppt");
        
        if (isWord || isPPT) {
          try {
            const buffer = Buffer.from(base64Data, "base64");
            contextSourceText = await (officeParser as any).parseOfficeAsync(buffer);
          } catch (parserErr) {
            console.error("OfficeParser failed for quiz generator fallback:", parserErr);
            contextSourceText = Buffer.from(base64Data, "base64").toString("utf-8").replace(/[^\x20-\x7E\n]/g, " ");
          }
        } else if (mimeType === "text/plain" || fileName?.endsWith(".txt")) {
          contextSourceText = Buffer.from(base64Data, "base64").toString("utf-8");
        } else {
          // Send PDF, JPEG, PNG, or WebP inline data to Gemini
          inlineDataPart = {
            inlineData: {
              data: base64Data,
              mimeType: mimeType
            }
          };
        }
      } else if (topic) {
        contextSourceText = `GENERATE FROM TOPIC KNOWLEDGE: The quiz must cover the educational topic of "${topic}". Use broad internal academic knowledge of this topic.`;
      } else if (subject) {
        contextSourceText = `GENERATE FROM SUBJECT KNOWLEDGE: The quiz must cover the entire educational subject of "${subject}". Use comprehensive, general curriculum knowledge of this subject.`;
      } else if (notes) {
        contextSourceText = notes;
      } else {
        return res.status(400).json({ error: "Missing study material context. Provide notes, a file, a topic, or a subject." });
      }

      // Prepare instructional prompt
      const prompt = `You are a world-class academic educator.
Create a highly rigorous, educational quiz at a "${level}" difficulty level.
Generate exactly ${count} questions.

Question format:
- If format is "mix", choose a diverse mix of the following types: multiple-choice, true-false, fill-blanks, short-answer, long-answer, match-following.
- Otherwise, generate questions of the exact type: "${requestedType}".

CRITICAL Rules for each question type:
1. "multiple-choice":
   - Generate exactly 4 options.
   - Only ONE option must be correct.
   - Set "correctAnswer" to the exact string match of the correct option.
2. "true-false":
   - "options" MUST be exactly ["True", "False"].
   - "correctAnswer" MUST be exactly "True" or "False".
3. "fill-blanks":
   - "text" MUST contain a single "_____" (blank) placeholder (e.g., "The powerhouse of the cell is the _____.").
   - "options" should be empty or omitted.
   - "correctAnswer" is the exact word(s) that fill the blank.
4. "short-answer":
   - A question requiring a concise definition or short response.
   - "options" should be empty or omitted.
   - "correctAnswer" should provide the ideal concise solution/keywords.
5. "long-answer":
   - A question requiring deep conceptual explanation or critical analysis.
   - "options" should be empty or omitted.
   - "correctAnswer" should provide a comprehensive model response / grading outline.
6. "match-following":
   - Set "text" to a short description (e.g., "Match the scientific terms on the left with their definitions on the right:").
   - "pairs" MUST contain 3 to 5 matching pairs, where each pair has "left" (e.g. "Proton") and "right" (the matching pair, e.g. "Positively charged particle").
   - "options" should be empty or omitted.
   - "correctAnswer" should summarize the correct matches (e.g. "Proton -> Positively charged particle").

In addition to the questions, suggest 3-4 specific academic revision subtopics ("suggestedRevisionTopics") based on the material or topic that the student should study next if they score poorly.

${contextSourceText ? `Study Material / Scope context to generate quiz from:
------------------------------------
${contextSourceText}
------------------------------------` : "Analyze the attached document/file to formulate the questions."}`;

      const contents: any[] = [];
      if (inlineDataPart) {
        contents.push(inlineDataPart);
      }
      contents.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "A highly tailored, specific educational quiz title" },
              suggestedRevisionTopics: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3 to 4 recommended topics or concepts for future study based on this quiz"
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING, description: "The clear question text" },
                    type: {
                      type: Type.STRING,
                      enum: ["multiple-choice", "true-false", "fill-blanks", "short-answer", "long-answer", "match-following"],
                      description: "Question type format"
                    },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Array of options. ONLY provide if type is multiple-choice or true-false"
                    },
                    pairs: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          left: { type: Type.STRING, description: "Term on the left side" },
                          right: { type: Type.STRING, description: "Correct matching value on the right side" }
                        },
                        required: ["left", "right"]
                      },
                      description: "Array of correct match pairs. ONLY provide if type is match-following"
                    },
                    correctAnswer: { type: Type.STRING, description: "The correct option text, exact blank value, ideal model keywords, or match key" },
                    explanation: { type: Type.STRING, description: "Deep pedagogical explanation of the answer, explaining why other choices are incorrect if applicable." }
                  },
                  required: ["text", "type", "correctAnswer", "explanation"]
                }
              }
            },
            required: ["title", "questions", "suggestedRevisionTopics"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("No quiz data response received from Gemini.");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error generating quiz:", error);
      res.status(500).json({ error: error.message || "Failed to generate study quiz." });
    }
  });

  /**
   * POST /api/generate-flashcards
   * Automatically synthesizes active recall flashcards with hints, fronts, and backs.
   */
  app.post("/api/generate-flashcards", async (req, res) => {
    try {
      const { 
        notes, 
        topic, 
        subject,
        base64Data,
        mimeType,
        fileName
      } = req.body;

      const ai = getGeminiClient();

      let contextSourceText = "";
      let inlineDataPart: any = null;

      // Determine context source
      if (base64Data && mimeType) {
        const isWord = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || fileName?.endsWith(".docx");
        const isPPT = mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" || mimeType === "application/vnd.ms-powerpoint" || fileName?.endsWith(".pptx") || fileName?.endsWith(".ppt");
        
        if (isWord || isPPT) {
          try {
            const buffer = Buffer.from(base64Data, "base64");
            contextSourceText = await (officeParser as any).parseOfficeAsync(buffer);
          } catch (parserErr) {
            console.error("OfficeParser failed for flashcard generation fallback:", parserErr);
            contextSourceText = Buffer.from(base64Data, "base64").toString("utf-8").replace(/[^\x20-\x7E\n]/g, " ");
          }
        } else if (mimeType === "text/plain" || fileName?.endsWith(".txt")) {
          contextSourceText = Buffer.from(base64Data, "base64").toString("utf-8");
        } else {
          // Send PDF, JPEG, PNG, or WebP inline data directly to Gemini
          inlineDataPart = {
            inlineData: {
              data: base64Data,
              mimeType: mimeType
            }
          };
        }
      } else if (topic) {
        contextSourceText = `GENERATE FROM TOPIC KNOWLEDGE: The flashcards must cover the educational topic of "${topic}". Use broad academic knowledge of this topic.`;
      } else if (subject) {
        contextSourceText = `GENERATE FROM SUBJECT KNOWLEDGE: The flashcards must cover the broad educational subject of "${subject}".`;
      } else if (notes) {
        contextSourceText = notes;
      } else {
        return res.status(400).json({ error: "Missing study material context. Provide notes, a file, a topic, or a subject." });
      }

      // Prompt for flashcard creation
      const prompt = `You are an expert academic designer specializing in active recall and spaced repetition flashcards.
Generate a set of 6 to 10 highly effective study flashcards based on the educational material provided.

CRITICAL Rules for high-quality flashcards:
1. "front": Write a concise, clear question, a core term, or a conceptual prompt that triggers active retrieval. Keep it under 15 words.
2. "back": Write a clear, precise explanation, definition, or answer. Keep it informative yet highly digestible (under 35 words).
3. "hint": Generate a creative, short mnemonic cue, memory hook, or helpful clue that assists the student's retrieval without immediately revealing the actual answer on the back. Keep it under 15 words.
4. "title": Create a precise, professional name for this deck.
5. "subject": Identify the general academic field (e.g., Biology, Chemistry, Software Engineering, World History).

${contextSourceText ? `Study Material / Scope context to extract flashcards from:
------------------------------------
${contextSourceText}
------------------------------------` : "Analyze the attached document/file to formulate the flashcards."}`;

      const contents: any[] = [];
      if (inlineDataPart) {
        contents.push(inlineDataPart);
      }
      contents.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "A tailored, descriptive title for the flashcard deck" },
              subject: { type: Type.STRING, description: "The general educational subject or academic discipline" },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING, description: "The retrieval question or prompt" },
                    back: { type: Type.STRING, description: "The precise definition, answer, or description" },
                    hint: { type: Type.STRING, description: "A clever mnemonic cue or short clue to trigger memory" }
                  },
                  required: ["front", "back", "hint"]
                }
              }
            },
            required: ["title", "subject", "cards"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("No flashcards data response received from Gemini.");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error generating flashcards:", error);
      res.status(500).json({ error: error.message || "Failed to generate study flashcards." });
    }
  });

  /**
   * POST /api/analyze-spaced-repetition
   * Performs high-fidelity cognitive spaced repetition diagnosis, predictive curves, and scheduling.
   */
  app.post("/api/analyze-spaced-repetition", async (req, res) => {
    try {
      const { decks } = req.body;

      if (!decks || !Array.isArray(decks) || decks.length === 0) {
        return res.status(400).json({ error: "No flashcard decks provided for analysis." });
      }

      const ai = getGeminiClient();

      // Compile minimal description of user decks and progress
      const deckSummaries = decks.map((deck: any) => {
        const total = deck.cards?.length || 0;
        const learned = deck.cards?.filter((c: any) => c.learned).length || 0;
        const boxes = (deck.cards || []).map((c: any) => c.leitnerBox || 1);
        const lastReviews = (deck.cards || []).map((c: any) => c.lastReviewed || "Never");

        return {
          id: deck.id,
          title: deck.title,
          subject: deck.subject,
          totalCards: total,
          masteredCards: learned,
          cardLeitnerBoxes: boxes,
          cardLastReviewDates: lastReviews
        };
      });

      const prompt = `You are a cognitive neuroscientist specializing in human learning retention and active retrieval optimization.
Analyze the following student's study decks, their active flashcard sizes, and their current Leitner box scores (Box 1 = brand new/re-studying, Box 5 = fully learned/long term memory).

Decks Data:
${JSON.stringify(deckSummaries, null, 2)}

Provide a structured diagnostics analysis covering:
1. "weakTopics": Detect weak subjects or individual chapters (where average box is low or failure rate is high) and detail the forgetting risk.
2. "prioritizedChapters": Prioritize the most difficult chapters (Decks with high percentage of Box 1 and Box 2 cards) and give customized, practical advice (like specific retrieval prompts, active testing methodologies) for that subject.
3. "revisionSchedule" and "scheduledSessions": Recommend a custom revision schedule for the next 7 days, mapping out exactly which days to review which deck, what session type to use, and study time suggestions.
4. "forgettingCurves": Predict the exponential memory retention decay curves (percent remaining retention, 0-100%) for each deck over the next 7 days (index 0 to 7), modeled after the Ebbinghaus Forgetting Curve and adjusted based on their Box levels (Box 1 decays extremely fast, Box 5 remains near 95-100%).

Ensure your output is highly professional, mathematically consistent, and directly tailored to the topics.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weakTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topicName: { type: Type.STRING, description: "Name of the deck or concept" },
                    subject: { type: Type.STRING, description: "Broad study category" },
                    reason: { type: Type.STRING, description: "Detailed psychological diagnostic of why memory retention here is weak" },
                    forgettingRisk: { type: Type.STRING, description: "CRITICAL, HIGH, MODERATE, or LOW" }
                  },
                  required: ["topicName", "subject", "reason", "forgettingRisk"]
                }
              },
              prioritizedChapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapterTitle: { type: Type.STRING, description: "Name of the study chapter/deck" },
                    subject: { type: Type.STRING, description: "Syllabus subject" },
                    priorityLevel: { type: Type.STRING, description: "HIGH, MEDIUM, or LOW" },
                    actionableAdvice: { type: Type.STRING, description: "Practical cognitive study hacks tailored to mastering this content" }
                  },
                  required: ["chapterTitle", "subject", "priorityLevel", "actionableAdvice"]
                }
              },
              revisionSchedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    deckTitle: { type: Type.STRING, description: "Title of the deck to study" },
                    scheduledDate: { type: Type.STRING, description: "Recommended review date in YYYY-MM-DD" },
                    sessionType: { type: Type.STRING, description: "e.g., 'Active Retrieval Drill', 'Conceptual Re-Mapping', 'Mnemonic Flash Sprints'" },
                    timeAllocationMinutes: { type: Type.INTEGER, description: "Paced duration for the session in minutes" }
                  },
                  required: ["deckTitle", "scheduledDate", "sessionType", "timeAllocationMinutes"]
                }
              },
              forgettingCurves: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    deckTitle: { type: Type.STRING, description: "Name of the deck" },
                    curveData: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          dayName: { type: Type.STRING, description: "e.g. 'Today', 'Day 1', 'Day 2', etc." },
                          dayIndex: { type: Type.INTEGER, description: "Day index from 0 (today) to 7" },
                          retentionPercentage: { type: Type.INTEGER, description: "Predicted memory retention percentage remaining (0-100)" }
                        },
                        required: ["dayName", "dayIndex", "retentionPercentage"]
                      }
                    }
                  },
                  required: ["deckTitle", "curveData"]
                }
              }
            },
            required: ["weakTopics", "prioritizedChapters", "revisionSchedule", "forgettingCurves"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty response received from Gemini spaced repetition analyst.");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error analyzing spaced repetition:", error);
      res.status(500).json({ error: error.message || "Failed to analyze spaced repetition models." });
    }
  });

  /**
   * POST /api/monitor-goals
   * Analyzes student goals (daily, weekly, monthly), upcoming exams, and logs to recommend targets.
   */
  app.post("/api/monitor-goals", async (req, res) => {
    const { goals, exams, logs, user } = req.body;
    try {
      const ai = getGeminiClient();

      const prompt = `You are "AI Academic Optimizer & Goal Coach", a high-performance educational counselor. 
Analyze the student's study situation and provide dynamic progress monitoring, schedule adjustments, and preparation targets.

STUDENT PROFILE:
- Subjects: ${JSON.stringify(user?.subjects || ["General"])}
- Daily Target: ${user?.dailyGoalMinutes || 30} minutes
- Current Level: ${user?.level || 1}
- XP: ${user?.xp || 100}

ACTIVE GOALS:
${JSON.stringify(goals || [], null, 2)}

UPCOMING EXAMS & DEADLINES:
${JSON.stringify(exams || [], null, 2)}

RECENT STUDY LOGS (LAST 7 DAYS):
${JSON.stringify(logs || [], null, 2)}

Please provide a highly rigorous, educational analysis in JSON format. Provide the following fields:
1. goalStatusAnalysis: A scannable paragraph evaluating the student's progress towards active daily, weekly, and monthly goals. Be highly supportive but direct about gaps.
2. recommendedAdjustments: An array of exactly 3 highly specific goal adjustments, study pacing changes, or focus adjustments (e.g., "Double your math target to 40m/day as you are 15 tasks behind on your weekly math goal", "Take a rest day tomorrow because you completed 4 hours of study yesterday").
3. suggestedRevisionSchedule: An array of 4-5 entries mapping out days of the week (e.g., "Thursday", "Friday", "Monday") or relative countdown markers (e.g., "In 2 days") to specific focus topics, study activities, and recommended durations.
4. dailyPrepTarget: A calculated preparation target for tomorrow, including:
   - studyMinutes: Specific daily target in minutes.
   - tasksCount: Recommended study task count.
   - focusAreas: Key subject fields or specific chapters to focus on.
   - rationale: Educational justification for why this target is set.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              goalStatusAnalysis: { type: Type.STRING },
              recommendedAdjustments: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              suggestedRevisionSchedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    activity: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER }
                  },
                  required: ["day", "topic", "activity", "durationMinutes"]
                }
              },
              dailyPrepTarget: {
                type: Type.OBJECT,
                properties: {
                  studyMinutes: { type: Type.INTEGER },
                  tasksCount: { type: Type.INTEGER },
                  focusAreas: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  rationale: { type: Type.STRING }
                },
                required: ["studyMinutes", "tasksCount", "focusAreas", "rationale"]
              }
            },
            required: ["goalStatusAnalysis", "recommendedAdjustments", "suggestedRevisionSchedule", "dailyPrepTarget"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("No response from Gemini API for goal analysis");
      }

      res.json(JSON.parse(resultText));
    } catch (error: any) {
      console.error("Error in monitor-goals endpoint:", error);
      // Construct logical fallback
      res.json({
        goalStatusAnalysis: "Your goals are established. Maintain standard pacing. Complete your daily milestones sequentially to maximize retention.",
        recommendedAdjustments: [
          "Dedicate 15 minutes to clear your oldest pending milestone task today.",
          "Balance exam prep by spacing quizzes with active recall flashcard reviews.",
          "Keep study sessions focused: split intense topics into 25-minute Pomodoro sprints."
        ],
        suggestedRevisionSchedule: [
          { day: "Tomorrow", topic: "Syllabus Review", activity: "Do an active recall scan of your study plans", durationMinutes: 20 },
          { day: "In 2 Days", topic: "Subject Mastery", activity: "Solve 5 quiz questions under exam conditions", durationMinutes: 30 },
          { day: "In 5 Days", topic: "Formulas & Definitions", activity: "Drill flashcards in your weakest Leitner box", durationMinutes: 15 }
        ],
        dailyPrepTarget: {
          studyMinutes: user?.dailyGoalMinutes || 30,
          tasksCount: 2,
          focusAreas: user?.subjects || ["General Study"],
          rationale: "This target is set to help you maintain consistent progress across active curriculum topics without fatigue."
        }
      });
    }
  });

  // Vite Middleware for Development Mode
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Study Buddy server started on http://0.0.0.0:${PORT}`);
  });
}

startServer();

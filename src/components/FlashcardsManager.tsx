import React, { useState, useEffect, useRef } from "react";
import { Flashcard, FlashcardDeck } from "../types";
import { 
  Sparkles, 
  Plus, 
  Trash2, 
  Heart, 
  CheckCircle, 
  HelpCircle, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  BookOpen, 
  FileText, 
  GraduationCap, 
  ArrowRight,
  Search,
  Check,
  Calendar,
  Layers,
  Award,
  Flame,
  Upload,
  Lightbulb,
  Brain,
  TrendingDown,
  AlertTriangle,
  Clock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend 
} from "recharts";

interface FlashcardsManagerProps {
  user: { uid: string; displayName: string; xp: number } | null;
  onLogStudyTime: (minutes: number) => void;
  onRewardXp?: (xp: number) => void;
}

export default function FlashcardsManager({ user, onLogStudyTime, onRewardXp }: FlashcardsManagerProps) {
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  
  // Tabs: 'decks' | 'daily' | 'create' | 'spaced-rep'
  const [subTab, setSubTab] = useState<"decks" | "daily" | "create" | "spaced-rep">("decks");
  
  // Create state (manual)
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [newDeckSubject, setNewDeckSubject] = useState("");
  const [manualCards, setManualCards] = useState<Omit<Flashcard, "id" | "learned" | "favorite">[]>([]);
  const [manualFront, setManualFront] = useState("");
  const [manualBack, setManualBack] = useState("");
  const [manualHint, setManualHint] = useState("");

  // AI Generation input state
  const [aiInputSource, setAiInputSource] = useState<"text" | "topic" | "subject" | "file">("text");
  const [aiNotes, setAiNotes] = useState("");
  const [aiTopic, setAiTopic] = useState("");
  const [aiSubject, setAiSubject] = useState("");
  const [aiFile, setAiFile] = useState<{ name: string; type: string; base64: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active Deck Study Mode State
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [studyFilter, setStudyFilter] = useState<"all" | "active" | "learned" | "favorites">("all");

  // Search/Filter Decks
  const [deckSearch, setDeckSearch] = useState("");

  // Daily Revision state
  const [dailyReviewCards, setDailyReviewCards] = useState<{ deckId: string; deckTitle: string; card: Flashcard }[]>([]);
  const [dailyIndex, setDailyIndex] = useState(0);
  const [dailyFlipped, setDailyFlipped] = useState(false);
  const [dailyShowHint, setDailyShowHint] = useState(false);

  // Success Feedback Toast
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Spaced Repetition states
  const [srAnalysis, setSrAnalysis] = useState<{
    weakTopics: { topicName: string; subject: string; reason: string; forgettingRisk: string }[];
    prioritizedChapters: { chapterTitle: string; subject: string; priorityLevel: string; actionableAdvice: string }[];
    revisionSchedule: { deckTitle: string; scheduledDate: string; sessionType: string; timeAllocationMinutes: number }[];
    forgettingCurves: { deckTitle: string; curveData: { dayName: string; dayIndex: number; retentionPercentage: number }[] }[];
  } | null>(null);
  const [srLoading, setSrLoading] = useState(false);
  const [srError, setSrError] = useState<string | null>(null);
  const [selectedCurveDeck, setSelectedCurveDeck] = useState<string>("");

  // Auto-select first curve deck
  useEffect(() => {
    if (decks.length > 0 && !selectedCurveDeck) {
      setSelectedCurveDeck(decks[0].title);
    }
  }, [decks, selectedCurveDeck]);

  // Trigger analysis
  const runSpacedRepetitionAnalysis = async (forceDecks?: FlashcardDeck[]) => {
    const decksToAnalyze = forceDecks || decks;
    if (decksToAnalyze.length === 0) {
      setSrAnalysis(null);
      return;
    }
    setSrLoading(true);
    setSrError(null);
    try {
      const response = await fetch("/api/analyze-spaced-repetition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decks: decksToAnalyze })
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to calculate spaced repetition parameters.");
      }
      const data = await response.json();
      setSrAnalysis(data);
    } catch (err: any) {
      console.error(err);
      setSrError(err.message || "An error occurred during spaced repetition modeling.");
    } finally {
      setSrLoading(false);
    }
  };

  // Run automatically when the tab changes to 'spaced-rep' or when decks load first time
  useEffect(() => {
    if (subTab === "spaced-rep" && decks.length > 0 && !srAnalysis && !srLoading) {
      runSpacedRepetitionAnalysis();
    }
  }, [subTab, decks]);

  // Load Decks from localStorage for current user
  useEffect(() => {
    if (!user) return;
    const key = `study_buddy_decks_${user.uid}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        setDecks(JSON.parse(stored));
      } catch (err) {
        console.error("Failed to parse flashcard decks:", err);
      }
    } else {
      // Seed initial default biology / computer science decks so it doesn't look empty
      const sampleDecks: FlashcardDeck[] = [
        {
          id: "deck-sample-1",
          title: "Neural Networks Foundations",
          subject: "Computer Science",
          createdAt: new Date().toISOString(),
          cards: [
            {
              id: "c1",
              front: "What is an Activation Function?",
              back: "A mathematical function applied to a neural network node to determine if it should fire, introducing non-linearity to the network.",
              hint: "Think about Sigmoid, ReLU, or step function thresholds.",
              learned: false,
              favorite: false,
              leitnerBox: 1
            },
            {
              id: "c2",
              front: "What does Backpropagation do?",
              back: "An algorithm that calculates the gradient of the loss function with respect to the weights, propagating errors backward to update parameters.",
              hint: "Core engine for gradient descent optimization.",
              learned: false,
              favorite: true,
              leitnerBox: 1
            },
            {
              id: "c3",
              front: "Explain Overfitting.",
              back: "When a model learns the training data's noise and details too well, failing to generalize to unseen test datasets.",
              hint: "Opposite of underfitting. Think high variance.",
              learned: true,
              favorite: false,
              leitnerBox: 3
            }
          ]
        },
        {
          id: "deck-sample-2",
          title: "Mitochondrial Respiration",
          subject: "Biology",
          createdAt: new Date(Date.now() - 86400000).toISOString(),
          cards: [
            {
              id: "b1",
              front: "What is ATP?",
              back: "Adenosine triphosphate, the primary energy currency of cells, produced during cellular respiration.",
              hint: "Contains high-energy phosphate bonds.",
              learned: false,
              favorite: false,
              leitnerBox: 1
            },
            {
              id: "b2",
              front: "Where does the Krebs Cycle occur?",
              back: "Inside the mitochondrial matrix.",
              hint: "Also called the citric acid cycle.",
              learned: false,
              favorite: false,
              leitnerBox: 1
            }
          ]
        }
      ];
      setDecks(sampleDecks);
      localStorage.setItem(key, JSON.stringify(sampleDecks));
    }
  }, [user]);

  // Save Decks to localStorage
  const saveDecksToStorage = (updatedDecks: FlashcardDeck[]) => {
    if (!user) return;
    setDecks(updatedDecks);
    localStorage.setItem(`study_buddy_decks_${user.uid}`, JSON.stringify(updatedDecks));
  };

  // Helper: Trigger Feedback Toast
  const triggerToast = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  // Calculate Daily Spaced Repetition Due Cards (Leitner System)
  useEffect(() => {
    const compiled: typeof dailyReviewCards = [];
    const today = new Date();

    decks.forEach((deck) => {
      deck.cards.forEach((card) => {
        const lastRevDate = card.lastReviewed ? new Date(card.lastReviewed) : null;
        const box = card.leitnerBox || 1;
        
        // Spaced intervals: Box 1: daily (0 days), Box 2: 2 days, Box 3: 4 days, Box 4: 7 days, Box 5: 14 days
        const intervalMap: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 7, 5: 14 };
        const requiredInterval = intervalMap[box] || 0;

        let isDue = false;
        if (!lastRevDate) {
          isDue = true; // Never reviewed
        } else {
          const diffMs = today.getTime() - lastRevDate.getTime();
          const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          if (diffDays >= requiredInterval) {
            isDue = true;
          }
        }

        // Include in daily revision if it is due AND not completely learned (or optionally keep learned in loop if due)
        if (isDue && !card.learned) {
          compiled.push({
            deckId: deck.id,
            deckTitle: deck.title,
            card
          });
        }
      });
    });

    setDailyReviewCards(compiled);
    setDailyIndex(0);
    setDailyFlipped(false);
    setDailyShowHint(false);
  }, [decks]);

  // Handle manual card addition during Deck Creation
  const handleAddManualCard = () => {
    if (!manualFront.trim() || !manualBack.trim()) {
      alert("Front prompt and Back answer are required.");
      return;
    }
    setManualCards([
      ...manualCards,
      { front: manualFront, back: manualBack, hint: manualHint }
    ]);
    setManualFront("");
    setManualBack("");
    setManualHint("");
    triggerToast("Card added to local list!");
  };

  const handleRemoveManualCard = (index: number) => {
    setManualCards(manualCards.filter((_, i) => i !== index));
  };

  // Save manual deck
  const handleSaveManualDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckTitle.trim() || !newDeckSubject.trim()) {
      alert("Please provide a Title and Subject for this Deck.");
      return;
    }
    if (manualCards.length === 0) {
      alert("Please add at least one flashcard to your deck first.");
      return;
    }

    const newDeck: FlashcardDeck = {
      id: `deck-${Date.now()}`,
      title: newDeckTitle,
      subject: newDeckSubject,
      createdAt: new Date().toISOString(),
      cards: manualCards.map((mc, idx) => ({
        id: `card-${idx}-${Date.now()}`,
        front: mc.front,
        back: mc.back,
        hint: mc.hint || "Try recall the key concept.",
        learned: false,
        favorite: false,
        leitnerBox: 1
      }))
    };

    const updated = [newDeck, ...decks];
    saveDecksToStorage(updated);
    
    // Reset form
    setNewDeckTitle("");
    setNewDeckSubject("");
    setManualCards([]);
    setSubTab("decks");
    setActiveDeckId(newDeck.id);
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    
    triggerToast("Manual Flashcard Deck Created!");
  };

  // Handle File Upload Change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      alert("File size limit is 8MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      setAiFile({
        name: file.name,
        type: file.type,
        base64
      });
    };
    reader.readAsDataURL(file);
  };

  // Automatically Generate Flashcards with Gemini
  const handleGenerateAIDeck = async () => {
    setIsGenerating(true);
    setGenerationError(null);

    const payload: any = {};
    if (aiInputSource === "file") {
      if (!aiFile) {
        setGenerationError("Please choose or upload a document/image file.");
        setIsGenerating(false);
        return;
      }
      payload.base64Data = aiFile.base64;
      payload.mimeType = aiFile.type;
      payload.fileName = aiFile.name;
    } else if (aiInputSource === "topic") {
      if (!aiTopic.trim()) {
        setGenerationError("Please enter a study topic.");
        setIsGenerating(false);
        return;
      }
      payload.topic = aiTopic;
    } else if (aiInputSource === "subject") {
      if (!aiSubject.trim()) {
        setGenerationError("Please enter a syllabus subject.");
        setIsGenerating(false);
        return;
      }
      payload.subject = aiSubject;
    } else {
      if (!aiNotes.trim()) {
        setGenerationError("Please write or paste study notes.");
        setIsGenerating(false);
        return;
      }
      payload.notes = aiNotes;
    }

    try {
      const response = await fetch("/api/generate-flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to generate flashcards.");
      }

      const rawDeck = await response.json();
      
      const newDeck: FlashcardDeck = {
        id: `deck-ai-${Date.now()}`,
        title: rawDeck.title || "AI Generated Deck",
        subject: rawDeck.subject || "General Study",
        createdAt: new Date().toISOString(),
        cards: (rawDeck.cards || []).map((card: any, index: number) => ({
          id: `card-ai-${index}-${Date.now()}`,
          front: card.front,
          back: card.back,
          hint: card.hint || "Take a moment to recall...",
          learned: false,
          favorite: false,
          leitnerBox: 1
        }))
      };

      if (newDeck.cards.length === 0) {
        throw new Error("Gemini returned zero cards. Try adjusting your study content prompt.");
      }

      // Save
      const updated = [newDeck, ...decks];
      saveDecksToStorage(updated);

      // Navigate to it
      setActiveDeckId(newDeck.id);
      setCurrentCardIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      setSubTab("decks");
      
      // Clear inputs
      setAiNotes("");
      setAiTopic("");
      setAiSubject("");
      setAiFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      // Log study time for creating material (equivalent to 10 mins reading)
      onLogStudyTime(10);
      if (onRewardXp) onRewardXp(40); // 40 XP reward for generating structured materials

      triggerToast(`AI generated ${newDeck.cards.length} flashcards in "${newDeck.title}"!`);
    } catch (err: any) {
      console.error(err);
      setGenerationError(err.message || "An unexpected error occurred during AI generation.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Delete Deck
  const handleDeleteDeck = (deckId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this deck? All review histories will be lost.")) return;
    const updated = decks.filter((d) => d.id !== deckId);
    saveDecksToStorage(updated);
    if (activeDeckId === deckId) {
      setActiveDeckId(null);
    }
    triggerToast("Deck deleted successfully.");
  };

  // Flashcard updates: favorite, learned status
  const handleUpdateCardStatus = (deckId: string, cardId: string, updates: Partial<Flashcard>) => {
    const updatedDecks = decks.map((deck) => {
      if (deck.id !== deckId) return deck;
      return {
        ...deck,
        cards: deck.cards.map((c) => {
          if (c.id !== cardId) return c;
          return { ...c, ...updates };
        })
      };
    });
    saveDecksToStorage(updatedDecks);
  };

  // Leitner Repetition Spaced Progress Update: "Got it right" (up) or "Need review" (reset)
  const handleLeitnerRepetition = (deckId: string, cardId: string, isCorrect: boolean) => {
    const targetDeck = decks.find((d) => d.id === deckId);
    if (!targetDeck) return;
    const targetCard = targetDeck.cards.find((c) => c.id === cardId);
    if (!targetCard) return;

    const currentBox = targetCard.leitnerBox || 1;
    let nextBox = currentBox;

    if (isCorrect) {
      nextBox = Math.min(currentBox + 1, 5); // Promote box up to max 5
      if (onRewardXp) onRewardXp(5); // 5 XP award for correct active recall
    } else {
      nextBox = 1; // Demote back to Box 1 for intensive review
    }

    handleUpdateCardStatus(deckId, cardId, {
      leitnerBox: nextBox,
      lastReviewed: new Date().toISOString().split("T")[0] // today's date
    });

    onLogStudyTime(1); // 1 minute studied for tracking active learning metrics

    // Auto advance card after user votes
    setTimeout(() => {
      if (subTab === "daily") {
        if (dailyIndex < dailyReviewCards.length - 1) {
          setDailyIndex(dailyIndex + 1);
          setDailyFlipped(false);
          setDailyShowHint(false);
        } else {
          triggerToast("Spaced repetition revision session finished!");
          setSubTab("decks");
        }
      } else {
        const activeDeck = decks.find((d) => d.id === activeDeckId);
        if (activeDeck) {
          const filteredCards = getFilteredCards(activeDeck.cards);
          if (currentCardIndex < filteredCards.length - 1) {
            setCurrentCardIndex(currentCardIndex + 1);
            setIsFlipped(false);
            setShowHint(false);
          } else {
            triggerToast("You've gone through this list! Great job.");
          }
        }
      }
    }, 400);
  };

  // Helper to filter cards based on studying filter status
  const getFilteredCards = (cards: Flashcard[]) => {
    switch (studyFilter) {
      case "active":
        return cards.filter((c) => !c.learned);
      case "learned":
        return cards.filter((c) => c.learned);
      case "favorites":
        return cards.filter((c) => c.favorite);
      default:
        return cards;
    }
  };

  const activeDeck = decks.find((d) => d.id === activeDeckId);
  const activeDeckCards = activeDeck ? getFilteredCards(activeDeck.cards) : [];
  const currentCard = activeDeckCards[currentCardIndex];

  // Search filtered Decks
  const searchedDecks = decks.filter((d) => {
    const term = deckSearch.toLowerCase();
    return d.title.toLowerCase().includes(term) || d.subject.toLowerCase().includes(term);
  });

  const getClientSideSRBackup = () => {
    // Generates mathematically simulated spaced repetition params based on real Leitner Boxes
    const backupCurves = decks.map(deck => {
      const avgBox = deck.cards.length > 0
        ? deck.cards.reduce((acc, c) => acc + (c.leitnerBox || 1), 0) / deck.cards.length
        : 1;
      // Exponential decay S based on box level: Box 1 decays fast (half-life 1 day), Box 5 decays slow (half-life 30 days)
      const halfLife = avgBox <= 1.5 ? 1.2 : avgBox <= 2.5 ? 3.5 : avgBox <= 3.5 ? 7.5 : avgBox <= 4.5 ? 15 : 30;
      
      const curveData = Array.from({ length: 8 }).map((_, i) => {
        // R = e^(-t/S)
        const dayIndex = i;
        const retention = Math.round(100 * Math.exp(-dayIndex / halfLife));
        const dayLabels = ["Today", "Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];
        return {
          dayName: dayLabels[i],
          dayIndex,
          retentionPercentage: Math.max(15, retention)
        };
      });

      return {
        deckTitle: deck.title,
        curveData
      };
    });

    const backupWeakTopics = decks
      .map(deck => {
        const box1Count = deck.cards.filter(c => (c.leitnerBox || 1) <= 2).length;
        const ratio = deck.cards.length > 0 ? box1Count / deck.cards.length : 0;
        let risk = "LOW";
        let reason = "Solid mastery established with high active-recall Leitner status.";
        if (ratio > 0.6) {
          risk = "CRITICAL";
          reason = `Over 60% of cards are in Box 1 & 2. Accelerated cognitive decay predicted in ${deck.title}.`;
        } else if (ratio > 0.3) {
          risk = "HIGH";
          reason = `Significant portion of active memory queue remains unverified. Medium forgetting hazard.`;
        } else if (ratio > 0) {
          risk = "MODERATE";
          reason = `Most material has been promoted. Minor revision recommended to maintain absolute retention.`;
        }
        return {
          topicName: deck.title,
          subject: deck.subject,
          reason,
          forgettingRisk: risk
        };
      })
      .filter(t => t.forgettingRisk !== "LOW" || decks.length <= 2);

    const backupPrioritized = decks.map(deck => {
      const box1Count = deck.cards.filter(c => (c.leitnerBox || 1) <= 2).length;
      const ratio = deck.cards.length > 0 ? box1Count / deck.cards.length : 0;
      const priority = ratio > 0.5 ? "HIGH" : ratio > 0.2 ? "MEDIUM" : "LOW";
      
      let actionableAdvice = "Deploy active recall sprints. Mix front-prompt queries with custom written outlines to seal neural connections.";
      if (deck.subject.toLowerCase().includes("biol") || deck.subject.toLowerCase().includes("med")) {
        actionableAdvice = "Focus on visual association and systemic loop mapping. Relate terms back to physiological cycles.";
      } else if (deck.subject.toLowerCase().includes("comput") || deck.subject.toLowerCase().includes("code") || deck.subject.toLowerCase().includes("eng")) {
        actionableAdvice = "Apply the Feynman technique: explain this concept aloud in simple terms. Write down basic implementations of algorithms.";
      } else if (deck.subject.toLowerCase().includes("math") || deck.subject.toLowerCase().includes("calc")) {
        actionableAdvice = "Derive formulas on scratchpads. Avoid passive reading of answers; work out the intermediate proofs.";
      }

      return {
        chapterTitle: deck.title,
        subject: deck.subject,
        priorityLevel: priority,
        actionableAdvice
      };
    }).sort((a,b) => (b.priorityLevel === "HIGH" ? 1 : -1));

    const backupSchedule = decks.map((deck, idx) => {
      const dates = [0, 1, 2, 3, 4, 5, 6].map(offset => {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        return d.toISOString().split("T")[0];
      });

      return {
        deckTitle: deck.title,
        scheduledDate: dates[(idx * 2 + 1) % 7],
        sessionType: idx % 2 === 0 ? "Active Retrieval Drill" : "Conceptual Re-Mapping",
        timeAllocationMinutes: idx % 2 === 0 ? 15 : 25
      };
    });

    return {
      weakTopics: backupWeakTopics,
      prioritizedChapters: backupPrioritized,
      revisionSchedule: backupSchedule,
      forgettingCurves: backupCurves
    };
  };

  return (
    <div className="space-y-8 animate-fade-in" id="flashcards-manager-frame">
      {/* Dynamic Toast Feedback Notification */}
      {feedbackMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white border border-slate-800 text-xs py-3 px-5 rounded-xl shadow-lg flex items-center gap-2 animate-fade-in">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span className="font-semibold">{feedbackMessage}</span>
        </div>
      )}

      {/* Header Panel */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-5.5 h-5.5 text-indigo-600" />
            AI Active Flashcards
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Master definitions, formulas, and complex concepts through Spaced Repetition (Leitner System) and AI hints.
          </p>
        </div>

        {/* Tabs switcher */}
        <div className="flex items-center gap-1.5 bg-slate-100/60 p-1 rounded-xl border border-slate-200/40 w-full md:w-auto">
          <button
            onClick={() => { setSubTab("decks"); setActiveDeckId(null); }}
            className={`flex-1 md:flex-none py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1 ${
              subTab === "decks" && !activeDeckId
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            My Decks
          </button>
          
          <button
            onClick={() => setSubTab("daily")}
            className={`flex-1 md:flex-none py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1 relative ${
              subTab === "daily"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Daily Workout
            {dailyReviewCards.length > 0 && (
              <span className="absolute -top-1.5 -right-1 px-1.5 py-0.5 bg-rose-500 text-white text-[9px] font-bold rounded-full animate-bounce">
                {dailyReviewCards.length}
              </span>
            )}
          </button>

          <button
            onClick={() => { setSubTab("create"); setActiveDeckId(null); }}
            className={`flex-1 md:flex-none py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1 ${
              subTab === "create"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Build Deck
          </button>

          <button
            onClick={() => { setSubTab("spaced-rep"); setActiveDeckId(null); }}
            className={`flex-1 md:flex-none py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1 ${
              subTab === "spaced-rep"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Brain className="w-3.5 h-3.5 text-indigo-500" />
            AI Spaced Repetition
          </button>
        </div>
      </div>

      {/* SUBTAB CONTENT: STUDY DECKS AND LIST */}
      {subTab === "decks" && !activeDeckId && (
        <div className="space-y-6">
          {/* Deck Search and quick metrics */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:max-w-xs">
              <span className="absolute inset-y-0 left-3 flex items-center text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Search deck title or subject..."
                value={deckSearch}
                onChange={(e) => setDeckSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all placeholder:text-slate-450"
              />
            </div>
            
            <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
              <div className="flex items-center gap-1">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>{decks.length} Decks</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>
                  {decks.reduce((sum, d) => sum + d.cards.filter((c) => c.learned).length, 0)} Mastered
                </span>
              </div>
            </div>
          </div>

          {/* Grid of Decks */}
          {searchedDecks.length === 0 ? (
            <div className="p-12 border border-dashed border-slate-200 rounded-2xl text-center space-y-3 bg-white">
              <div className="p-3 bg-slate-50 rounded-full w-12 h-12 flex items-center justify-center mx-auto text-slate-400">
                <Layers className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-500 font-medium max-w-xs mx-auto">
                No decks found. Write some text or paste files to automatically generate a study set, or build one manually.
              </p>
              <button
                onClick={() => setSubTab("create")}
                className="py-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs"
              >
                Create One Now
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {searchedDecks.map((deck) => {
                const total = deck.cards.length;
                const learnedCount = deck.cards.filter((c) => c.learned).length;
                const progressPct = total > 0 ? Math.round((learnedCount / total) * 100) : 0;
                
                return (
                  <div
                    key={deck.id}
                    onClick={() => {
                      setActiveDeckId(deck.id);
                      setCurrentCardIndex(0);
                      setIsFlipped(false);
                      setShowHint(false);
                    }}
                    className="bg-white border border-slate-100 hover:border-indigo-200 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all cursor-pointer relative group flex flex-col justify-between min-h-[160px]"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="text-[10px] font-bold text-indigo-600 px-2 py-0.5 bg-indigo-50 rounded-full uppercase tracking-wider">
                          {deck.subject}
                        </span>
                        
                        <button
                          onClick={(e) => handleDeleteDeck(deck.id, e)}
                          className="text-slate-300 hover:text-rose-600 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-indigo-600 transition-colors">
                        {deck.title}
                      </h3>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-100/60">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500">
                        <span>{total} Cards</span>
                        <span className="font-mono text-indigo-600">{progressPct}% mastered</span>
                      </div>
                      
                      {/* Master progress line */}
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE DECK STUDY SCREEN */}
      {subTab === "decks" && activeDeckId && activeDeck && (
        <div className="space-y-6">
          {/* Deck navigation bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100/60">
            <button
              onClick={() => setActiveDeckId(null)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Return to all Decks
            </button>

            <div>
              <h3 className="text-sm font-bold text-slate-900">{activeDeck.title}</h3>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">{activeDeck.subject}</p>
            </div>

            {/* Filter studying */}
            <div className="flex items-center gap-1 bg-slate-100/60 p-1 rounded-xl border border-slate-200/40">
              {[
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "learned", label: "Learned" },
                { id: "favorites", label: "Favorites" }
              ].map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => {
                    setStudyFilter(filter.id as any);
                    setCurrentCardIndex(0);
                    setIsFlipped(false);
                    setShowHint(false);
                  }}
                  className={`py-1 px-2.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                    studyFilter === filter.id
                      ? "bg-white text-indigo-600 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {/* If deck is empty under filter */}
          {activeDeckCards.length === 0 ? (
            <div className="p-16 border border-dashed border-slate-200 rounded-3xl text-center space-y-3 bg-white">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-full w-12 h-12 flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-500 font-medium">
                No cards match the active filter: <strong className="text-indigo-600">"{studyFilter}"</strong>.
              </p>
              <button
                onClick={() => setStudyFilter("all")}
                className="py-1 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Show All Cards
              </button>
            </div>
          ) : (
            <div className="max-w-xl mx-auto space-y-6">
              {/* Card visual stack indicator */}
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Leitner Level: <strong className="text-indigo-600 font-mono">Box {currentCard?.leitnerBox || 1}</strong></span>
                <span>{currentCardIndex + 1} of {activeDeckCards.length}</span>
              </div>

              {/* 3D FLIP CARD ELEMENT */}
              <div 
                className="relative w-full h-80 cursor-pointer group"
                style={{ perspective: "1000px" }}
                onClick={() => setIsFlipped(!isFlipped)}
              >
                {/* INNER CONTAINER FOR ROTATION */}
                <div 
                  className="w-full h-full relative duration-500 rounded-3xl transition-transform"
                  style={{ 
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)"
                  }}
                >
                  {/* CARD FRONT SIDE */}
                  <div 
                    className="absolute inset-0 bg-white border border-slate-100 rounded-3xl p-8 flex flex-col justify-between shadow-xs select-none"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] font-bold text-indigo-500 px-2 py-0.5 bg-indigo-50 rounded-full uppercase tracking-wider">
                        ACTIVE RECALL
                      </span>
                      
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUpdateCardStatus(activeDeck.id, currentCard.id, { favorite: !currentCard.favorite });
                            triggerToast(currentCard.favorite ? "Removed from Favorites" : "Saved to Favorites!");
                          }}
                          className={`p-1.5 rounded-full hover:bg-slate-50 transition-colors ${
                            currentCard?.favorite ? "text-amber-500" : "text-slate-300 hover:text-slate-500"
                          }`}
                        >
                          <Heart className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                    </div>

                    <div className="my-auto text-center px-4 space-y-4">
                      <p className="text-base font-bold text-slate-800 leading-relaxed md:text-lg">
                        {currentCard?.front}
                      </p>
                      <p className="text-[11px] text-slate-400 font-medium">Click Card to Flip & Reveal</p>
                    </div>

                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>{activeDeck.title}</span>
                      <span className="flex items-center gap-1 text-slate-500">
                        <RefreshCw className="w-3 h-3 text-indigo-500" /> Click to Flip
                      </span>
                    </div>
                  </div>

                  {/* CARD BACK SIDE */}
                  <div 
                    className="absolute inset-0 bg-indigo-600 border border-indigo-700 rounded-3xl p-8 flex flex-col justify-between text-white shadow-xs select-none"
                    style={{ 
                      backfaceVisibility: "hidden", 
                      transform: "rotateY(180deg)" 
                    }}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                        ANSWER OUTLINE
                      </span>
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpdateCardStatus(activeDeck.id, currentCard.id, { learned: !currentCard.learned });
                          triggerToast(currentCard.learned ? "Returned to active study loop" : "Marked as Mastered! (+10 XP)");
                          if (!currentCard.learned && onRewardXp) onRewardXp(10);
                        }}
                        className={`p-1.5 rounded-full hover:bg-white/10 transition-colors ${
                          currentCard?.learned ? "text-emerald-300" : "text-indigo-200 hover:text-white"
                        }`}
                      >
                        <CheckCircle className="w-4.5 h-4.5 fill-current" />
                      </button>
                    </div>

                    <div className="my-auto text-center px-4 space-y-3">
                      <p className="text-sm md:text-base font-medium leading-relaxed text-white/95">
                        {currentCard?.back}
                      </p>
                    </div>

                    <div className="flex justify-between items-center text-[10px] font-semibold text-indigo-100">
                      <span>Box {currentCard?.leitnerBox || 1} • Spaced Repetition</span>
                      <span>Click to Flip back</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* CARD AI HINT BOX */}
              <div className="bg-amber-50/50 border border-amber-100/60 rounded-2xl p-4.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-bold text-amber-800">Need a memory prompt?</span>
                  </div>
                  <button
                    onClick={() => setShowHint(!showHint)}
                    className="text-[10px] font-bold text-amber-700 hover:underline flex items-center gap-0.5"
                  >
                    {showHint ? "Hide hint" : "Reveal AI hint"}
                  </button>
                </div>
                
                <AnimatePresence>
                  {showHint && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-3.5 pt-3.5 border-t border-amber-100 text-xs font-medium text-amber-900 leading-relaxed italic"
                    >
                      💡 {currentCard?.hint}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ACTION BUTTONS: CARD NAVIGATION & LEITNER VOTING */}
              <div className="space-y-4">
                {isFlipped ? (
                  <div className="grid grid-cols-2 gap-3.5 animate-fade-in">
                    <button
                      onClick={() => handleLeitnerRepetition(activeDeck.id, currentCard.id, false)}
                      className="py-3 px-4 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 font-bold text-xs rounded-2xl cursor-pointer transition-colors text-center flex items-center justify-center gap-2"
                    >
                      ❌ Need Review
                    </button>
                    
                    <button
                      onClick={() => handleLeitnerRepetition(activeDeck.id, currentCard.id, true)}
                      className="py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-2xl cursor-pointer shadow-xs transition-all text-center flex items-center justify-center gap-2"
                    >
                      ✅ Got It Right!
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <button
                      onClick={() => {
                        if (currentCardIndex > 0) {
                          setCurrentCardIndex(currentCardIndex - 1);
                          setIsFlipped(false);
                          setShowHint(false);
                        }
                      }}
                      disabled={currentCardIndex === 0}
                      className="flex-1 py-2.5 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-600 border border-slate-150 rounded-xl text-xs font-semibold cursor-pointer text-center flex items-center justify-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Prev
                    </button>
                    
                    <button
                      onClick={() => setIsFlipped(true)}
                      className="flex-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer text-center shadow-xs flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Reveal Solution
                    </button>

                    <button
                      onClick={() => {
                        if (currentCardIndex < activeDeckCards.length - 1) {
                          setCurrentCardIndex(currentCardIndex + 1);
                          setIsFlipped(false);
                          setShowHint(false);
                        }
                      }}
                      disabled={currentCardIndex === activeDeckCards.length - 1}
                      className="flex-1 py-2.5 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-600 border border-slate-150 rounded-xl text-xs font-semibold cursor-pointer text-center flex items-center justify-center gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: DAILY REVISION WORKOUT */}
      {subTab === "daily" && (
        <div className="space-y-6">
          <div className="max-w-xl mx-auto space-y-6">
            <div className="bg-indigo-50 border border-indigo-100/50 p-5 rounded-2xl flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                  SPACED REPETITION ENGINE
                </span>
                <h3 className="text-sm font-bold text-slate-900">Leitner Fitness Workout</h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  We've gathered all active cards whose review intervals fall due today based on their current box scores.
                </p>
              </div>

              <div className="w-14 h-14 bg-indigo-600 rounded-full flex flex-col items-center justify-center text-white select-none">
                <span className="text-lg font-extrabold leading-none">{dailyReviewCards.length}</span>
                <span className="text-[8px] font-bold uppercase mt-0.5">DUE</span>
              </div>
            </div>

            {/* Display actual cards if any are due */}
            {dailyReviewCards.length === 0 ? (
              <div className="p-16 border border-dashed border-slate-200 rounded-3xl text-center space-y-4 bg-white">
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-full w-14 h-14 flex items-center justify-center mx-auto">
                  <Award className="w-7 h-7 animate-bounce" />
                </div>
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-slate-900">Spaced Repetition Completed!</h4>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                    Excellent work! You have 0 flashcards due for revision right now. Your learning retention curve is optimal. Come back tomorrow!
                  </p>
                </div>
                <button
                  onClick={() => setSubTab("decks")}
                  className="py-2 px-5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Browse Regular Decks
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Active due progress */}
                <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                  <span className="flex items-center gap-1.5">
                    Source Deck: <span className="text-indigo-600">{dailyReviewCards[dailyIndex]?.deckTitle}</span>
                  </span>
                  <span>{dailyIndex + 1} of {dailyReviewCards.length} Due</span>
                </div>

                {/* 3D Flip Card */}
                <div 
                  className="relative w-full h-80 cursor-pointer group"
                  style={{ perspective: "1000px" }}
                  onClick={() => setDailyFlipped(!dailyFlipped)}
                >
                  <div 
                    className="w-full h-full relative duration-500 rounded-3xl transition-transform"
                    style={{ 
                      transformStyle: "preserve-3d",
                      transform: dailyFlipped ? "rotateY(180deg)" : "rotateY(0deg)"
                    }}
                  >
                    {/* Front */}
                    <div 
                      className="absolute inset-0 bg-white border border-slate-100 rounded-3xl p-8 flex flex-col justify-between shadow-xs select-none"
                      style={{ backfaceVisibility: "hidden" }}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] font-bold text-amber-600 px-2 py-0.5 bg-amber-50 rounded-full uppercase tracking-wider">
                          DUE RECALL
                        </span>
                        
                        <div className="flex items-center gap-1">
                          <span className="text-[9px] font-bold text-indigo-600 px-2 py-0.5 bg-indigo-50 rounded-md">
                            Leitner Box {dailyReviewCards[dailyIndex]?.card.leitnerBox}
                          </span>
                        </div>
                      </div>

                      <div className="my-auto text-center px-4 space-y-4">
                        <p className="text-base font-bold text-slate-800 leading-relaxed md:text-lg">
                          {dailyReviewCards[dailyIndex]?.card.front}
                        </p>
                        <p className="text-[11px] text-slate-400 font-medium">Click Card to Flip & Reveal</p>
                      </div>

                      <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                        <span>{dailyReviewCards[dailyIndex]?.deckTitle}</span>
                        <span className="flex items-center gap-1 text-slate-500">
                          <RefreshCw className="w-3 h-3 text-indigo-500" /> Click to Flip
                        </span>
                      </div>
                    </div>

                    {/* Back */}
                    <div 
                      className="absolute inset-0 bg-indigo-600 border border-indigo-700 rounded-3xl p-8 flex flex-col justify-between text-white shadow-xs select-none"
                      style={{ 
                        backfaceVisibility: "hidden", 
                        transform: "rotateY(180deg)" 
                      }}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                          ANSWER OUTLINE
                        </span>
                      </div>

                      <div className="my-auto text-center px-4 space-y-3">
                        <p className="text-sm md:text-base font-medium leading-relaxed text-white/95">
                          {dailyReviewCards[dailyIndex]?.card.back}
                        </p>
                      </div>

                      <div className="flex justify-between items-center text-[10px] font-semibold text-indigo-100">
                        <span>Box {dailyReviewCards[dailyIndex]?.card.leitnerBox} • Interval Retention</span>
                        <span>Click to Flip back</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hint Box */}
                <div className="bg-amber-50/50 border border-amber-100/60 rounded-2xl p-4.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      <span className="text-xs font-bold text-amber-800">Need a memory prompt?</span>
                    </div>
                    <button
                      onClick={() => setDailyShowHint(!dailyShowHint)}
                      className="text-[10px] font-bold text-amber-700 hover:underline flex items-center gap-0.5"
                    >
                      {dailyShowHint ? "Hide hint" : "Reveal AI hint"}
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {dailyShowHint && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3.5 pt-3.5 border-t border-amber-100 text-xs font-medium text-amber-900 leading-relaxed italic"
                      >
                        💡 {dailyReviewCards[dailyIndex]?.card.hint}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Score / Leitner updates */}
                <div className="space-y-4">
                  {dailyFlipped ? (
                    <div className="grid grid-cols-2 gap-3.5 animate-fade-in">
                      <button
                        onClick={() => handleLeitnerRepetition(dailyReviewCards[dailyIndex].deckId, dailyReviewCards[dailyIndex].card.id, false)}
                        className="py-3 px-4 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 font-bold text-xs rounded-2xl cursor-pointer transition-colors text-center"
                      >
                        ❌ Need Review (Demote to Box 1)
                      </button>
                      
                      <button
                        onClick={() => handleLeitnerRepetition(dailyReviewCards[dailyIndex].deckId, dailyReviewCards[dailyIndex].card.id, true)}
                        className="py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-2xl cursor-pointer shadow-xs transition-colors text-center"
                      >
                        ✅ Got It Right! (Promote Up)
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDailyFlipped(true)}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl cursor-pointer shadow-xs transition-all text-center flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Reveal Solution
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB CONTENT: BUILD FLASHCARD DECK (MANUAL OR AI) */}
      {subTab === "create" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          
          {/* LEFT COLUMN: AUTO GENERATE DECK WITH GEMINI */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-2xs space-y-5">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                AI Deck Builder
              </h3>
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Powered by Gemini 3.5 Flash</p>
            </div>

            <div className="space-y-4">
              {/* Input Source Choice */}
              <div className="flex bg-slate-100/60 p-1 rounded-xl border border-slate-200/30">
                {[
                  { id: "text", label: "Paste Notes" },
                  { id: "topic", label: "Topic" },
                  { id: "subject", label: "Subject" },
                  { id: "file", label: "Upload File" }
                ].map((src) => (
                  <button
                    key={src.id}
                    onClick={() => {
                      setAiInputSource(src.id as any);
                      setGenerationError(null);
                    }}
                    className={`flex-1 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                      aiInputSource === src.id
                        ? "bg-white text-indigo-600 shadow-3xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>

              {/* Error boundary alert */}
              {generationError && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-xl text-xs font-semibold leading-relaxed">
                  ⚠️ {generationError}
                </div>
              )}

              {/* DYNAMIC FORM AREA */}
              {aiInputSource === "text" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    Study Notes / Lecture Transcript
                  </label>
                  <textarea
                    rows={6}
                    placeholder="Paste definitions, textbook chapters, or raw concept summaries here. Gemini will synthesize them into active-recall prompts and memory hints."
                    value={aiNotes}
                    onChange={(e) => setAiNotes(e.target.value)}
                    className="w-full p-3.5 bg-slate-50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-2xl text-xs outline-none transition-all placeholder:text-slate-400 font-medium"
                  />
                </div>
              )}

              {aiInputSource === "topic" && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    Specific Topic
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Photosynthesis Dark Reactions, Turing Machines, Roman Empire"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all placeholder:text-slate-400 font-medium"
                  />
                </div>
              )}

              {aiInputSource === "subject" && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    Subject Field
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Organic Chemistry, Macroeconomics, Discrete Mathematics"
                    value={aiSubject}
                    onChange={(e) => setAiSubject(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all placeholder:text-slate-400 font-medium"
                  />
                </div>
              )}

              {aiInputSource === "file" && (
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                    Choose Documents, Scans, or Slides
                  </label>
                  
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-slate-200 bg-slate-50 hover:bg-slate-100/50 hover:border-indigo-300 rounded-2xl p-6 text-center cursor-pointer transition-all"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden"
                      accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,image/*"
                    />
                    <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-700">
                      {aiFile ? aiFile.name : "Drag & drop or click to upload file"}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium mt-1">
                      Supports PDF, PPTX, DOCX, TXT, PNG, JPEG (Max 8MB)
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateAIDeck}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-xs rounded-full cursor-pointer transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Extracting & structuring active-recall flashcards...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    Synthesize Flashcard Deck (+40 XP)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: CREATE DECK MANUALLY */}
          <form onSubmit={handleSaveManualDeck} className="bg-white border border-slate-100 rounded-2xl p-6 shadow-2xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-500" />
              Build Deck Manually
            </h3>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                  Deck Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Calculus Derivatives"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                  Subject Category
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Mathematics"
                  value={newDeckSubject}
                  onChange={(e) => setNewDeckSubject(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>
            </div>

            {/* In-form flashcard adder */}
            <div className="bg-slate-50/60 border border-slate-100 p-4.5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/50">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  Quick-add study card
                </span>
                <span className="text-[10px] font-bold text-indigo-600">{manualCards.length} ready</span>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Front Prompt</label>
                  <input
                    type="text"
                    placeholder="e.g., What is the derivative of sin(x)?"
                    value={manualFront}
                    onChange={(e) => setManualFront(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-lg text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Back Answer</label>
                  <input
                    type="text"
                    placeholder="e.g., cos(x)"
                    value={manualBack}
                    onChange={(e) => setManualBack(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-lg text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Mnemonic Hint (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Sells on continuous wave"
                    value={manualHint}
                    onChange={(e) => setManualHint(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-lg text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAddManualCard}
                  className="w-full py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Stage Flashcard
                </button>
              </div>
            </div>

            {/* List of staged cards */}
            {manualCards.length > 0 && (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                <label className="text-[9px] font-bold text-slate-400 uppercase pl-1">Staged Cards Queue</label>
                {manualCards.map((mc, idx) => (
                  <div key={idx} className="bg-slate-50 border border-slate-100 p-2.5 rounded-xl flex items-center justify-between text-[11px] gap-2">
                    <div className="truncate">
                      <strong className="text-slate-700">Q:</strong> {mc.front} <br />
                      <strong className="text-indigo-600">A:</strong> {mc.back}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveManualCard(idx)}
                      className="text-slate-400 hover:text-rose-600 shrink-0 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={manualCards.length === 0}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs text-center"
            >
              Assemble & Deploy Manual Deck
            </button>
          </form>
        </div>
      )}

      {subTab === "spaced-rep" && (
        <div className="space-y-8 animate-fade-in" id="spaced-repetition-dashboard">
          {/* Welcome Card & Trigger Analysis */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-sm border border-slate-800/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-20 -mt-20"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -ml-20 -mb-20"></div>
            
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 text-[9px] font-bold uppercase tracking-wider rounded-full border border-indigo-400/20">
                  Cognitive Science & Memory Optimization
                </span>
                <h3 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2">
                  <Brain className="w-6 h-6 text-indigo-400" />
                  AI Spaced Repetition Planner
                </h3>
                <p className="text-xs text-slate-300 font-medium leading-relaxed">
                  Based on Ebbinghaus's exponential forgetting curve and your custom Leitner active recall performance, Gemini analyzes memory decay half-lives to organize perfect schedules and identify priority review subjects.
                </p>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => runSpacedRepetitionAnalysis()}
                  disabled={srLoading || decks.length === 0}
                  className="px-5 py-3 bg-white text-indigo-950 hover:bg-indigo-50 font-bold text-xs rounded-2xl cursor-pointer shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {srLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      Synthesizing Brain Models...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                      Run Real-Time AI Diagnostics (+15 XP)
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {decks.length === 0 ? (
            <div className="bg-white border border-slate-100 rounded-2xl p-10 text-center shadow-2xs space-y-3">
              <Brain className="w-12 h-12 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">No Flashcards Found</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
                You need to create at least one flashcard deck first so that the AI can perform predictive memory decay modeling.
              </p>
              <button
                type="button"
                onClick={() => setSubTab("create")}
                className="mt-2 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                Create Study Deck
              </button>
            </div>
          ) : (() => {
            const dataToUse = srAnalysis || getClientSideSRBackup();
            const uniqueDecks = Array.from(new Set(dataToUse.forgettingCurves.map(c => c.deckTitle)));
            const activeCurveDeck = selectedCurveDeck && uniqueDecks.includes(selectedCurveDeck) 
              ? selectedCurveDeck 
              : uniqueDecks[0] || "";

            // Sync schedule to Study Plan
            const handleSyncSchedule = () => {
              if (onRewardXp) {
                onRewardXp(15);
              }
              localStorage.setItem(`study_buddy_synced_schedule_${user?.uid}`, JSON.stringify(dataToUse.revisionSchedule));
              triggerToast("Spaced repetition revision schedule synced to your planner! (+15 XP)");
            };

            const curveDataset = dataToUse.forgettingCurves.find(c => c.deckTitle === activeCurveDeck)?.curveData || [];

            return (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                
                {/* LEFT COLUMNS (2) - DIAGNOSTICS & CHARTS */}
                <div className="xl:col-span-2 space-y-8">
                  
                  {/* FORGETTING CURVE VISUALIZER */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                          <TrendingDown className="w-4 h-4 text-indigo-500" />
                          Predicted Forgetting Curve
                        </h4>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Memory retention % decay modeled over the next 7 days</p>
                      </div>
                      
                      {/* Deck Selector */}
                      <select
                        value={activeCurveDeck}
                        onChange={(e) => setSelectedCurveDeck(e.target.value)}
                        className="p-2 bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 text-xs rounded-xl outline-none font-semibold text-slate-700 max-w-xs cursor-pointer"
                      >
                        {uniqueDecks.map((title) => (
                          <option key={title} value={title}>{title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="h-64 w-full" id="recharts-curve-wrapper">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={curveDataset} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorRetention" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                              <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis 
                            dataKey="dayName" 
                            stroke="#94a3b8" 
                            fontSize={10} 
                            fontWeight={600}
                            tickLine={false}
                          />
                          <YAxis 
                            stroke="#94a3b8" 
                            fontSize={10} 
                            fontWeight={600}
                            tickLine={false}
                            domain={[0, 100]}
                            unit="%"
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: "#0f172a", 
                              color: "#fff", 
                              borderRadius: "12px", 
                              fontSize: "11px",
                              border: "none",
                              boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)"
                            }}
                          />
                          <Legend />
                          <Area 
                            name="Predicted Retention"
                            type="monotone" 
                            dataKey="retentionPercentage" 
                            stroke="#6366f1" 
                            strokeWidth={2.5}
                            fillOpacity={1} 
                            fill="url(#colorRetention)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="bg-indigo-50/50 border border-indigo-100/30 p-3 rounded-xl flex items-start gap-2 text-[11px] text-indigo-950 font-medium">
                      <Lightbulb className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                      <span>
                        <strong>Ebbinghaus Axiom:</strong> Without active recall retrieval drills, cognitive memory decay accelerates. Reviewing before day 3 (retention falls below critical 60%) restarts the half-life strength back to 100%!
                      </span>
                    </div>
                  </div>

                  {/* DETECT WEAK TOPICS */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest pl-1 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                      Detected Weak Topics & Forgetting Risk
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {dataToUse.weakTopics.map((topic, index) => {
                        const isCritical = topic.forgettingRisk === "CRITICAL" || topic.forgettingRisk === "HIGH";
                        return (
                          <div 
                            key={index} 
                            className={`p-5 rounded-2xl border transition-all hover:shadow-2xs ${
                              isCritical 
                                ? "bg-rose-50/50 border-rose-100/70" 
                                : "bg-amber-50/40 border-amber-100/70"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-0.5">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{topic.subject}</span>
                                <h5 className="text-xs font-bold text-slate-800">{topic.topicName}</h5>
                              </div>
                              <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider ${
                                isCritical 
                                  ? "bg-rose-100 text-rose-700" 
                                  : "bg-amber-100 text-amber-700"
                              }`}>
                                {topic.forgettingRisk} RISK
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-semibold leading-relaxed mt-2.5 pl-2 border-l-2 border-slate-300">
                              {topic.reason}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* PRIORITIZE DIFFICULT CHAPTERS & STUDY ADVICE */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-2xs space-y-4">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      Cognitive Masterclass: Chapter Prioritization
                    </h4>

                    <div className="space-y-4 divide-y divide-slate-100">
                      {dataToUse.prioritizedChapters.map((ch, idx) => (
                        <div key={idx} className="pt-4 first:pt-0 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                              <h5 className="text-xs font-bold text-slate-800">{ch.chapterTitle}</h5>
                              <span className="text-[10px] text-slate-400 font-semibold">({ch.subject})</span>
                            </div>
                            <span className={`px-2 py-0.5 text-[9px] font-extrabold rounded-md ${
                              ch.priorityLevel === "HIGH" 
                                ? "bg-rose-50 text-rose-600 border border-rose-100" 
                                : ch.priorityLevel === "MEDIUM"
                                ? "bg-amber-50 text-amber-600 border border-amber-100"
                                : "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            }`}>
                              {ch.priorityLevel} PRIORITY
                            </span>
                          </div>
                          
                          <div className="bg-slate-50/60 rounded-xl p-3.5 flex items-start gap-2.5">
                            <Brain className="w-4.5 h-4.5 text-indigo-500 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-widest">AI Actionable Strategy</span>
                              <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                                {ch.actionableAdvice}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

                {/* RIGHT COLUMN (1) - WEEKLY SCHEDULE & ACTIONS */}
                <div className="space-y-6">
                  
                  {/* SCHEDULE PANEL */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-2xs space-y-5">
                    <div className="border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-500" />
                        Recommended Revision Schedule
                      </h4>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">AI Optimal Workout Calendar</p>
                    </div>

                    <div className="space-y-3.5">
                      {dataToUse.revisionSchedule.map((item, idx) => (
                        <div key={idx} className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl flex items-start gap-3 transition-colors hover:border-indigo-100/50">
                          <div className="bg-indigo-50 text-indigo-600 p-2 rounded-lg text-center shrink-0">
                            <Calendar className="w-4 h-4 mx-auto mb-0.5" />
                            <span className="text-[8px] font-extrabold block">
                              {(() => {
                                const d = new Date(item.scheduledDate);
                                return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                              })()}
                            </span>
                          </div>

                          <div className="space-y-1 flex-1 min-w-0">
                            <h5 className="text-xs font-bold text-slate-800 truncate">{item.deckTitle}</h5>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                              <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[9px]">{item.sessionType}</span>
                              <span className="flex items-center gap-0.5 text-slate-400">
                                <Clock className="w-3 h-3" /> {item.timeAllocationMinutes}m
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleSyncSchedule}
                      className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      Sync Schedule to Study Planner
                    </button>
                  </div>

                  {/* COGNITIVE EXPLAINER */}
                  <div className="bg-indigo-50/40 border border-indigo-100/50 rounded-2xl p-5 space-y-3">
                    <h5 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                      <Brain className="w-4 h-4 text-indigo-500" />
                      Spaced Repetition Axioms
                    </h5>
                    <ul className="space-y-2 text-[11px] text-slate-600 font-medium list-disc pl-4 leading-relaxed">
                      <li>The **Leitner box algorithm** uses 5 progressive boxes. Getting an answer correct promotes it; incorrect demotes it.</li>
                      <li>Review intervals increase with each promotion, saving you hundreds of hours of redundant repetition.</li>
                      <li>AI schedules prioritize decks with high concentrations of Box 1 & 2 cards (unmastered queue).</li>
                    </ul>
                  </div>

                </div>

              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

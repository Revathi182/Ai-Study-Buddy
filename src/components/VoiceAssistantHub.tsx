/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Play, 
  Square, 
  Sparkles, 
  BookOpen, 
  GraduationCap, 
  Award, 
  RotateCcw, 
  Sliders, 
  Settings, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  HelpCircle,
  Lightbulb,
  CornerDownRight,
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface VoiceAssistantHubProps {
  onLogStudyTime?: (minutes: number) => void;
  onRewardXp?: (xp: number) => void;
}

export default function VoiceAssistantHub({ onLogStudyTime, onRewardXp }: VoiceAssistantHubProps) {
  // Hub view tabs
  const [activeTab, setActiveTab] = useState<"study" | "quiz">("study");
  const [showSettings, setShowSettings] = useState(false);

  // Subjects list
  const subjects = [
    "Computer Science",
    "Biology & Medicine",
    "Chemistry & Physics",
    "History & Humanities",
    "Business & Finance",
    "Mathematics"
  ];
  const [selectedSubject, setSelectedSubject] = useState("Computer Science");
  const [topicInput, setTopicInput] = useState("");

  // Speech synthesis states
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>("");
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Speech recognition states
  const [isListening, setIsListening] = useState(false);
  const [recognizedText, setRecognizedText] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);

  // Voice Study Mode State
  const [studyTopic, setStudyTopic] = useState("");
  const [studyLoading, setStudyLoading] = useState(false);
  const [studyHistory, setStudyHistory] = useState<{ role: "user" | "model"; text: string }[]>([]);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  
  // Voice Quiz Mode State
  const [quizTopic, setQuizTopic] = useState("");
  const [quizLoading, setQuizLoading] = useState(false);
  const [currentQuiz, setCurrentQuiz] = useState<{
    question: string;
    hint: string;
    correctAnswer: string;
    acceptableKeywords: string[];
  } | null>(null);
  const [showQuizHint, setShowQuizHint] = useState(false);
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [evaluation, setEvaluation] = useState<{
    result: string;
    explanation: string;
    isMatch: boolean;
  } | null>(null);

  // Score states
  const [quizStats, setQuizStats] = useState({
    correct: 0,
    total: 0,
    streak: 0
  });

  const recognitionRef = useRef<any>(null);

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    const updateVoices = () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        const list = window.speechSynthesis.getVoices();
        setVoices(list);
        
        // Find a default English voice
        const englishVoice = list.find(v => v.lang.startsWith("en-") && (v.name.includes("Google") || v.name.includes("Natural")));
        if (englishVoice) {
          setSelectedVoiceName(englishVoice.name);
        } else if (list.length > 0) {
          setSelectedVoiceName(list[0].name);
        }
      }
    };

    updateVoices();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }

    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      const rec = new SpeechRecognitionClass();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setRecognizedText(transcript);
        setIsListening(false);

        // Auto-action depending on active tab
        if (activeTab === "study") {
          handleSendVoiceMessage(transcript);
        }
      };

      rec.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        if (event.error === "not-allowed") {
          setSpeechError("Microphone permission denied. Please allow mic access in your browser Settings.");
        } else {
          setSpeechError(`Voice input error: ${event.error}`);
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, [activeTab, studyHistory, currentQuiz]);

  // Handle speaking text aloud
  const speak = (text: string, onEndCallback?: () => void) => {
    if (!voiceEnabled || typeof window === "undefined" || !window.speechSynthesis) return;

    window.speechSynthesis.cancel(); // Stop anything current

    const cleanText = text
      .replace(/[\*\#\_]/g, "") // Remove markdown indicators
      .replace(/\[\d+\]/g, "") // Remove reference tags
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    if (selectedVoiceName) {
      const voice = voices.find(v => v.name === selectedVoiceName);
      if (voice) utterance.voice = voice;
    }

    utterance.rate = voiceSpeed;
    
    utterance.onstart = () => {
      setIsSpeaking(true);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      if (onEndCallback) onEndCallback();
    };

    utterance.onerror = (e) => {
      console.error("Speech synthesis error", e);
      setIsSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  // Toggle listening via STT
  const toggleListening = () => {
    if (!recognitionRef.current) {
      setSpeechError("Speech recognition API is not supported in this browser. Please try Chrome or Safari.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      stopSpeaking();
      setRecognizedText("");
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.error("Failed to start voice recognition", e);
      }
    }
  };

  // VOICE STUDY MODE ACTIONS
  const startVoiceStudy = async (customTopic?: string) => {
    const topicToQuery = customTopic || topicInput.trim();
    if (!topicToQuery) {
      setSpeechError("Please type a topic to start your spoken session!");
      return;
    }

    setStudyTopic(topicToQuery);
    setStudyLoading(true);
    setSpeechError(null);
    setStudyHistory([]);
    setSuggestedQuestions([]);
    stopSpeaking();

    try {
      const res = await fetch("/api/voice-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: selectedSubject,
          topic: topicToQuery,
          explanationMode: "Intermediate",
          history: []
        })
      });

      if (!res.ok) throw new Error("Could not formulate speech study lecture.");

      const data = await res.json();
      
      const newHistory = [
        { role: "model" as const, text: data.explanation }
      ];
      setStudyHistory(newHistory);
      setSuggestedQuestions(data.followUpQuestions || []);
      
      // Auto speak the explanation
      setTimeout(() => {
        speak(data.explanation);
      }, 300);

      if (onLogStudyTime) onLogStudyTime(5);
      if (onRewardXp) onRewardXp(10);
    } catch (err: any) {
      setSpeechError(err.message || "Failed to start verbal session.");
    } finally {
      setStudyLoading(false);
    }
  };

  const handleSendVoiceMessage = async (textToSend: string) => {
    if (!textToSend.trim() || studyLoading) return;

    // Append user query to history
    const updatedHistory = [...studyHistory, { role: "user" as const, text: textToSend }];
    setStudyHistory(updatedHistory);
    setStudyLoading(true);
    setSpeechError(null);
    setRecognizedText("");

    try {
      const res = await fetch("/api/voice-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: selectedSubject,
          topic: studyTopic,
          explanationMode: "Intermediate",
          history: updatedHistory
        })
      });

      if (!res.ok) throw new Error("Could not process spoken response.");

      const data = await res.json();
      
      setStudyHistory(prev => [...prev, { role: "model" as const, text: data.explanation }]);
      setSuggestedQuestions(data.followUpQuestions || []);
      
      // Speak response
      speak(data.explanation);

      if (onLogStudyTime) onLogStudyTime(2);
      if (onRewardXp) onRewardXp(5);
    } catch (err: any) {
      setSpeechError(err.message || "Conversation failed. Please click mic to try again.");
    } finally {
      setStudyLoading(false);
    }
  };

  // VOICE QUIZ MODE ACTIONS
  const generateVoiceQuiz = async () => {
    const topicToQuery = topicInput.trim() || "Core Foundations";
    setQuizTopic(topicToQuery);
    setQuizLoading(true);
    setSpeechError(null);
    setCurrentQuiz(null);
    setEvaluation(null);
    setRecognizedText("");
    setShowQuizHint(false);
    stopSpeaking();

    try {
      const res = await fetch("/api/voice-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: selectedSubject,
          topic: topicToQuery,
          difficulty: "Intermediate"
        })
      });

      if (!res.ok) throw new Error("Could not construct spoken quiz.");

      const data = await res.json();
      setCurrentQuiz(data);
      
      // Speak the quiz question
      setTimeout(() => {
        speak(data.question);
      }, 300);
    } catch (err: any) {
      setSpeechError(err.message || "Failed to generate quiz question.");
    } finally {
      setQuizLoading(false);
    }
  };

  const evaluateQuizAnswer = async (spokenAnswer: string) => {
    if (!currentQuiz || !spokenAnswer.trim()) return;

    setEvaluationLoading(true);
    setSpeechError(null);
    stopSpeaking();

    try {
      const res = await fetch("/api/voice-quiz-evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: currentQuiz.question,
          correctAnswer: currentQuiz.correctAnswer,
          studentAnswer: spokenAnswer
        })
      });

      if (!res.ok) throw new Error("Oral evaluation failed.");

      const data = await res.json();
      setEvaluation(data);

      // Score and XP reward handling
      const isCorrect = data.result === "Correct" || data.result === "Partially Correct";
      setQuizStats(prev => ({
        correct: prev.correct + (isCorrect ? 1 : 0),
        total: prev.total + 1,
        streak: isCorrect ? prev.streak + 1 : 0
      }));

      if (isCorrect && onRewardXp) {
        onRewardXp(15);
      } else if (onRewardXp) {
        onRewardXp(5); // Consolation XP for effort
      }

      // Read back verbal score feedback
      speak(data.explanation);
    } catch (err: any) {
      setSpeechError(err.message || "Failed to parse spoken answer.");
    } finally {
      setEvaluationLoading(false);
    }
  };

  const resetQuizSession = () => {
    setCurrentQuiz(null);
    setEvaluation(null);
    setRecognizedText("");
    setQuizStats({ correct: 0, total: 0, streak: 0 });
    stopSpeaking();
  };

  return (
    <div id="voice-assistant-hub" className="max-w-4xl mx-auto space-y-6">
      
      {/* Voice Hub Hero Header */}
      <div className="bg-gradient-to-r from-indigo-900 to-slate-900 rounded-3xl p-6 text-white text-left relative overflow-hidden shadow-md">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-6 opacity-10 pointer-events-none">
          <Mic className="w-80 h-80 rotate-12 text-indigo-400" />
        </div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-indigo-500/30 text-indigo-300 font-extrabold font-mono tracking-widest px-2.5 py-1 rounded-full border border-indigo-500/20 uppercase">
                Interactive Voice Engine
              </span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight font-sans">
              AI Spoken Learning Hub
            </h2>
            <p className="text-xs text-indigo-200/80 max-w-xl leading-relaxed">
              Study completely hands-free with high-fidelity Text-to-Speech lecture delivery and fluid Speech-to-Text conversation processing.
            </p>
          </div>

          {/* Quick Voice Settings Button */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-1.5 py-2 px-3.5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-xs font-bold text-white transition-all cursor-pointer shadow-sm self-start md:self-center"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Voice Config</span>
          </button>
        </div>

        {/* Slidout Settings config panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-5 pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-left"
            >
              {/* Voice toggle */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-indigo-300 uppercase tracking-wider font-mono">
                  Engine Playback
                </label>
                <button
                  onClick={() => {
                    if (voiceEnabled) stopSpeaking();
                    setVoiceEnabled(!voiceEnabled);
                  }}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                    voiceEnabled
                      ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-300"
                      : "bg-slate-800/40 border-slate-700 text-slate-400"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
                    {voiceEnabled ? "TTS Output Active" : "Muted"}
                  </span>
                  <span className="text-[9px] uppercase font-bold">{voiceEnabled ? "ON" : "OFF"}</span>
                </button>
              </div>

              {/* Speed Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="block text-[10px] font-bold text-indigo-300 uppercase tracking-wider font-mono">
                    Lecturer Speech Speed
                  </label>
                  <span className="text-[10px] font-mono text-indigo-300 font-bold">{voiceSpeed}x</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">Slow</span>
                  <input
                    type="range"
                    min="0.7"
                    max="1.6"
                    step="0.1"
                    value={voiceSpeed}
                    onChange={(e) => setVoiceSpeed(parseFloat(e.target.value))}
                    className="flex-grow accent-indigo-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg appearance-none"
                  />
                  <span className="text-[10px] text-slate-400">Fast</span>
                </div>
              </div>

              {/* Voice Selector */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-indigo-300 uppercase tracking-wider font-mono">
                  Lecturer Persona Accent
                </label>
                <select
                  value={selectedVoiceName}
                  onChange={(e) => setSelectedVoiceName(e.target.value)}
                  className="w-full py-2 px-3 bg-slate-800 border border-slate-700 rounded-xl text-[11px] font-semibold text-white focus:outline-none focus:border-indigo-500 outline-none"
                >
                  {voices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                  {voices.length === 0 && (
                    <option>Standard Default Voice</option>
                  )}
                </select>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main interactive grid panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Topic Input Selector Left Column */}
        <div className="lg:col-span-4 bg-white border border-slate-100 rounded-3xl p-5 shadow-xs space-y-5 text-left h-fit">
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold text-slate-950 flex items-center gap-1.5 uppercase tracking-wide">
              <Sliders className="w-4 h-4 text-indigo-600" />
              Configure Topic
            </h3>
            <p className="text-[10px] text-slate-400">Select standard academic core fields and specify customized learning modules.</p>
          </div>

          {/* Subject selections */}
          <div className="space-y-2">
            <label className="block text-[10px] font-extrabold font-mono text-slate-400 uppercase tracking-widest pl-0.5">
              Academy Field
            </label>
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((sub) => (
                <button
                  key={sub}
                  onClick={() => setSelectedSubject(sub)}
                  className={`py-1.5 px-2.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                    selectedSubject === sub
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-600 border-slate-100 hover:bg-slate-100"
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          {/* Topic text input */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-extrabold font-mono text-slate-400 uppercase tracking-widest pl-0.5">
              Session Topic
            </label>
            <input
              type="text"
              placeholder="e.g. Binary Search Tree, Krebs Cycle..."
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100"
            />
          </div>

          {/* Modes switch list */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <button
              onClick={() => {
                setActiveTab("study");
                resetQuizSession();
              }}
              className={`w-full p-3.5 rounded-2xl flex items-center gap-3 border text-left transition-all cursor-pointer ${
                activeTab === "study"
                  ? "bg-indigo-50/50 border-indigo-200/50 shadow-3xs"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                activeTab === "study" ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-500 border-slate-100"
              }`}>
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-extrabold leading-none ${activeTab === "study" ? "text-indigo-950" : "text-slate-700"}`}>
                  Voice Study Lecture
                </h4>
                <p className="text-[9px] text-slate-400 mt-1">Interactive verbal Q&A session.</p>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab("quiz");
                setStudyHistory([]);
                setSuggestedQuestions([]);
                stopSpeaking();
              }}
              className={`w-full p-3.5 rounded-2xl flex items-center gap-3 border text-left transition-all cursor-pointer ${
                activeTab === "quiz"
                  ? "bg-indigo-50/50 border-indigo-200/50 shadow-3xs"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                activeTab === "quiz" ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-500 border-slate-100"
              }`}>
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-extrabold leading-none ${activeTab === "quiz" ? "text-indigo-950" : "text-slate-700"}`}>
                  Voice Quiz Drills
                </h4>
                <p className="text-[9px] text-slate-400 mt-1">Auditory query oral evaluation.</p>
              </div>
            </button>
          </div>
        </div>

        {/* Main Workstation Canvas Column */}
        <div className="lg:col-span-8 flex flex-col min-h-[500px] bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-xs text-left">
          
          {/* Header */}
          <div className="bg-slate-50/80 border-b border-slate-100 px-6 py-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-black text-xs">
                {activeTab === "study" ? "💬" : "🎓"}
              </div>
              <div>
                <span className="text-xs font-extrabold text-slate-900 block leading-tight">
                  {activeTab === "study" ? "Conversational Voice Study" : "Verbal Oral Evaluator"}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5 font-mono uppercase tracking-wider">
                  Field: <strong className="text-indigo-600 font-bold">{selectedSubject}</strong>
                </span>
              </div>
            </div>

            {/* Quick controller details */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold bg-slate-200/50 border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
                {activeTab === "study" ? "LECTURE ACTIVE" : "QUIZ CORE"}
              </span>
            </div>
          </div>

          {/* Interactive Core */}
          <div className="flex-1 p-6 flex flex-col justify-between min-h-0 bg-[#FDFDFF]">
            
            {/* Dynamic Content Frame */}
            <div className="flex-1 overflow-y-auto min-h-0 pr-1 mb-5">
              
              {/* VOICE STUDY VIEW */}
              {activeTab === "study" && (
                <div className="space-y-4">
                  {studyHistory.length === 0 && !studyLoading && (
                    <div className="py-12 max-w-sm mx-auto text-center space-y-4">
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-2xl flex items-center justify-center mx-auto">
                        <Volume2 className="w-6 h-6 animate-pulse" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">Verbal Lecture Classroom</h4>
                        <p className="text-xs text-slate-400 leading-normal">
                          Type a topic on the left or select a pre-made item, then click the button below to generate a natural verbal concept breakdown.
                        </p>
                      </div>
                      
                      <div className="flex flex-wrap gap-1.5 justify-center pt-2">
                        {["Photosynthesis", "Turing Machine", "Krebs Cycle", "Quantum Superposition"].map(t => (
                          <button
                            key={t}
                            onClick={() => {
                              setTopicInput(t);
                              startVoiceStudy(t);
                            }}
                            className="py-1 px-2 border border-slate-100 rounded-lg text-[10px] font-bold text-indigo-600 hover:bg-slate-50 cursor-pointer"
                          >
                            + Study {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Conversation History thread */}
                  <div className="space-y-4">
                    {studyHistory.map((item, idx) => {
                      const isAI = item.role === "model";
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex gap-3 max-w-[85%] ${isAI ? "mr-auto text-left" : "ml-auto flex-row-reverse text-left"}`}
                        >
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${
                            isAI ? "bg-indigo-50 text-indigo-600 border border-indigo-100" : "bg-slate-900 text-white"
                          }`}>
                            {isAI ? "AI" : "ME"}
                          </div>
                          
                          <div className="space-y-1">
                            <div className={`p-4 rounded-2xl text-xs leading-relaxed ${
                              isAI 
                                ? "bg-white border border-slate-100 text-slate-800 shadow-2xs font-semibold" 
                                : "bg-indigo-600 text-white font-semibold"
                            }`}>
                              {item.text}
                              
                              {/* Read aloud trigger inside speech block */}
                              {isAI && (
                                <div className="mt-3.5 pt-2 border-t border-slate-100/50 flex items-center justify-between">
                                  <span className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">AUDIO LECTURE EXPLAINER</span>
                                  <button
                                    onClick={() => speak(item.text)}
                                    className="p-1 px-2.5 rounded-lg text-[9px] font-bold bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 flex items-center gap-1 cursor-pointer transition-all"
                                  >
                                    <Volume2 className="w-3 h-3 text-indigo-600" />
                                    Read Aloud
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}

                    {studyLoading && (
                      <div className="flex gap-3 max-w-[60%] mr-auto">
                        <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center text-[9px] font-bold shrink-0">
                          AI
                        </div>
                        <div className="bg-slate-50 border border-slate-100 text-slate-500 p-4 rounded-2xl text-xs flex items-center gap-2.5 shadow-3xs">
                          <span className="flex gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </span>
                          <span className="text-[10px] font-mono tracking-widest uppercase font-extrabold text-indigo-600/70">
                            Thinking of explanation...
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Suggested voice follow ups */}
                  {suggestedQuestions.length > 0 && !studyLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="p-4 bg-slate-50/50 border border-slate-100 rounded-2xl text-left space-y-2 mt-4 animate-fade-in"
                    >
                      <span className="text-[8px] font-bold font-mono tracking-wider text-slate-400 uppercase">SUGGESTED VERBAL RESPONSES (CLICK OR SPEAK)</span>
                      <div className="flex flex-col gap-1.5">
                        {suggestedQuestions.map((q, qidx) => (
                          <button
                            key={qidx}
                            onClick={() => handleSendVoiceMessage(q)}
                            className="p-2.5 bg-white hover:bg-indigo-50/40 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-900 text-left cursor-pointer transition-all flex items-center gap-2"
                          >
                            <CornerDownRight className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>
              )}

              {/* VOICE QUIZ VIEW */}
              {activeTab === "quiz" && (
                <div className="space-y-4">
                  
                  {/* Empty state or generator */}
                  {!currentQuiz && !quizLoading && (
                    <div className="py-12 max-w-sm mx-auto text-center space-y-4">
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-2xl flex items-center justify-center mx-auto">
                        <GraduationCap className="w-6 h-6 animate-pulse" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">Verbal Quiz Desk</h4>
                        <p className="text-xs text-slate-400 leading-normal">
                          Ready to evaluate your spoken understanding? The AI will verbally state a problem, listen to your reply, and orally evaluate you.
                        </p>
                      </div>
                      
                      <button
                        onClick={generateVoiceQuiz}
                        className="py-2.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-xs hover:shadow-md cursor-pointer transition-all"
                      >
                        Start Spoken Quiz Drills
                      </button>
                    </div>
                  )}

                  {quizLoading && (
                    <div className="py-16 text-center space-y-3">
                      <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                      <p className="text-xs text-indigo-600 font-mono tracking-widest uppercase font-extrabold animate-pulse">Formulating your spoken challenge...</p>
                    </div>
                  )}

                  {/* Active Question Panel */}
                  {currentQuiz && (
                    <div className="space-y-4 animate-fade-in">
                      
                      {/* Oral Question Card */}
                      <div className="p-5 bg-indigo-900 text-white border border-indigo-800 rounded-2xl relative overflow-hidden text-left shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-bold font-mono tracking-widest text-indigo-300 uppercase">ORAL EVALUATION QUESTION</span>
                          <span className="text-[9px] font-mono bg-indigo-800 px-2.5 py-0.5 rounded-full text-indigo-200">ACTIVE DRILL</span>
                        </div>
                        
                        <p className="text-sm font-bold leading-normal">
                          "{currentQuiz.question}"
                        </p>

                        <div className="flex justify-between items-center pt-2 border-t border-indigo-800">
                          <button
                            onClick={() => speak(currentQuiz.question)}
                            className="py-1 px-3 bg-white/10 hover:bg-white/20 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-indigo-300" />
                            Read Question Again
                          </button>

                          <button
                            onClick={() => setShowQuizHint(!showQuizHint)}
                            className="py-1 px-3 bg-indigo-800/40 hover:bg-indigo-800/60 rounded-lg text-[10px] font-bold flex items-center gap-1.5 text-indigo-300 transition-all cursor-pointer"
                          >
                            <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                            {showQuizHint ? "Hide Hint" : "Reveal Hint"}
                          </button>
                        </div>
                      </div>

                      {/* Quiz Hint slideout */}
                      {showQuizHint && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="p-3.5 bg-amber-50/50 border border-amber-100/60 rounded-xl text-xs text-amber-900 leading-normal flex items-start gap-2"
                        >
                          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Hint: </span>
                            <span>{currentQuiz.hint}</span>
                          </div>
                        </motion.div>
                      )}

                      {/* Answer entry & transcript block */}
                      <div className="bg-white border border-slate-100 rounded-2xl p-4.5 space-y-3 shadow-3xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-bold font-mono tracking-widest text-slate-400 uppercase">YOUR SPOKEN TRANSCRIPT</span>
                          {recognizedText && (
                            <span className="text-[8px] bg-indigo-50 text-indigo-600 font-extrabold px-2 py-0.5 rounded-full border border-indigo-100 font-mono">DRAFT TRANSCRIPTED</span>
                          )}
                        </div>

                        {/* Transcript visual block */}
                        <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl min-h-[60px] flex items-center justify-center text-center">
                          {recognizedText ? (
                            <p className="text-xs font-semibold text-slate-800 italic leading-relaxed">"{recognizedText}"</p>
                          ) : isListening ? (
                            <div className="flex flex-col items-center gap-2">
                              {/* Audio wave visual */}
                              <div className="flex gap-1 h-4 items-center">
                                {[1, 2, 3, 4, 5].map((i) => (
                                  <motion.div
                                    key={i}
                                    animate={{ height: ["4px", "16px", "4px"] }}
                                    transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
                                    className="w-1 bg-indigo-600 rounded-full"
                                  />
                                ))}
                              </div>
                              <span className="text-[10px] text-indigo-600 font-bold animate-pulse font-mono tracking-widest uppercase">Listening closely... Speak your answer now</span>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400 font-medium">Click the microphone below, speak your conceptual answer, and hit evaluate!</p>
                          )}
                        </div>

                        {/* Submit Button evaluations */}
                        {recognizedText && !evaluationLoading && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => evaluateQuizAnswer(recognizedText)}
                              className="flex-1 py-2 px-4 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-3xs"
                            >
                              Evaluate Spoken Answer
                            </button>
                            <button
                              onClick={() => {
                                setRecognizedText("");
                                toggleListening();
                              }}
                              className="py-2 px-3 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 transition-all cursor-pointer"
                            >
                              Redo Speak
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Evaluation result slideout */}
                      {evaluationLoading && (
                        <div className="p-6 text-center space-y-2">
                          <div className="w-7 h-7 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
                          <p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase font-extrabold">Evaluating verbal correctness...</p>
                        </div>
                      )}

                      {evaluation && !evaluationLoading && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className={`p-5 rounded-2xl border text-left shadow-3xs space-y-3 ${
                            evaluation.result === "Correct" 
                              ? "bg-emerald-50/50 border-emerald-200/50 text-emerald-950"
                              : evaluation.result === "Partially Correct"
                              ? "bg-indigo-50/50 border-indigo-200/50 text-indigo-950"
                              : "bg-red-50/50 border-red-200/50 text-red-950"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {evaluation.result === "Correct" ? (
                                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                              ) : evaluation.result === "Partially Correct" ? (
                                <CheckCircle className="w-5 h-5 text-indigo-500 shrink-0" />
                              ) : (
                                <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                              )}
                              <h4 className="text-xs font-extrabold uppercase tracking-wide">
                                Spoken Result: <strong className="font-black text-sm">{evaluation.result}</strong>
                              </h4>
                            </div>
                            <span className="text-[9px] font-bold font-mono uppercase bg-white/60 px-2 py-0.5 rounded-md border border-slate-100">
                              {evaluation.result === "Correct" ? "+15 XP" : evaluation.result === "Partially Correct" ? "+15 XP" : "+5 XP"}
                            </span>
                          </div>

                          <div className="text-xs font-semibold leading-relaxed">
                            {evaluation.explanation}
                          </div>

                          {/* Reference answer check */}
                          <div className="p-3 bg-white/70 border border-slate-200/20 rounded-xl text-xs space-y-1">
                            <span className="text-[9px] font-bold font-mono text-indigo-600 uppercase block">Model Answer Key</span>
                            <span className="font-extrabold text-slate-800">{currentQuiz.correctAnswer}</span>
                          </div>

                          {/* Action bottom options */}
                          <div className="flex gap-2.5 pt-2">
                            <button
                              onClick={generateVoiceQuiz}
                              className="py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold cursor-pointer transition-all flex items-center gap-1.5 shadow-2xs"
                            >
                              Next Quiz Question
                              <ChevronRight className="w-4 h-4" />
                            </button>

                            <button
                              onClick={resetQuizSession}
                              className="py-2 px-3 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold cursor-pointer transition-all"
                            >
                              Reset Score
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {/* Verbal stats banner bottom */}
                  {quizStats.total > 0 && (
                    <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 border border-slate-100 rounded-2xl text-center">
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-bold font-mono text-slate-400 uppercase block">ORAL ACCURACY</span>
                        <p className="text-sm font-black text-slate-800">
                          {Math.round((quizStats.correct / quizStats.total) * 100)}%
                        </p>
                      </div>
                      <div className="space-y-0.5 border-x border-slate-200/60">
                        <span className="text-[9px] font-bold font-mono text-slate-400 uppercase block">DRILLS COMPLETED</span>
                        <p className="text-sm font-black text-indigo-600">
                          {quizStats.correct} / {quizStats.total}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-bold font-mono text-slate-400 uppercase block">XP STREAK</span>
                        <p className="text-sm font-black text-amber-600 flex items-center justify-center gap-1">
                          🔥 {quizStats.streak}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Error notifications */}
            {speechError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 flex items-start gap-2.5 animate-fade-in text-left font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{speechError}</span>
              </div>
            )}

            {/* Speaking visual sound waves */}
            {isSpeaking && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mb-4 p-3 bg-indigo-50/40 border border-indigo-100/30 rounded-xl flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-indigo-600 animate-bounce shrink-0" />
                  <span className="text-[10px] text-indigo-800 font-extrabold font-mono uppercase tracking-widest animate-pulse">Lecturer voice playing back...</span>
                </div>
                
                {/* Custom animation waves */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5, 6].map((idx) => (
                    <motion.div
                      key={idx}
                      animate={{ height: ["4px", "14px", "4px"] }}
                      transition={{ duration: 0.6, repeat: Infinity, delay: idx * 0.1 }}
                      className="w-1 bg-indigo-500 rounded-full"
                    />
                  ))}
                  <button
                    onClick={stopSpeaking}
                    className="ml-3 p-1 hover:bg-red-100 text-red-600 rounded-lg transition-all cursor-pointer"
                    title="Stop Audio Playback"
                  >
                    <Square className="w-3.5 h-3.5 fill-red-600" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Input Action Form Footer */}
            <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex gap-3 items-center shrink-0">
              
              {/* Massive Microphones Button */}
              <button
                onClick={toggleListening}
                className={`w-14 h-14 rounded-full flex items-center justify-center border shrink-0 transition-all cursor-pointer ${
                  isListening
                    ? "bg-red-500 text-white border-red-500 animate-pulse shadow-md"
                    : "bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-sm"
                }`}
                title={isListening ? "Stop Speech Input" : "Speak to Tutor"}
              >
                {isListening ? <MicOff className="w-6 h-6 animate-bounce" /> : <Mic className="w-6 h-6" />}
              </button>

              <div className="flex-1 text-left">
                {activeTab === "study" ? (
                  <div className="space-y-1">
                    <p className="text-[11px] font-extrabold text-slate-800">
                      {isListening ? "Hearing you speak..." : isSpeaking ? "Listen to tutor..." : "Click Mic and speak to Q&A"}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      State your questions verbally or follow up on previous topics.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-[11px] font-extrabold text-slate-800">
                      {isListening ? "Formulating reply..." : "Click Mic and state your answer"}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      Speak your explanation clearly to complete verbal evaluations.
                    </p>
                  </div>
                )}
              </div>

              {/* Reset or launch triggers */}
              <div className="flex items-center gap-2">
                {activeTab === "study" ? (
                  <button
                    onClick={() => startVoiceStudy()}
                    disabled={studyLoading}
                    className="py-2.5 px-4 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Launch Lecture</span>
                  </button>
                ) : (
                  currentQuiz && (
                    <button
                      onClick={generateVoiceQuiz}
                      className="py-2.5 px-4 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Next Problem</span>
                    </button>
                  )
                )}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

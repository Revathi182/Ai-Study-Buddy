import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, 
  Send, 
  Trash2, 
  Volume2, 
  VolumeX, 
  GraduationCap, 
  Check, 
  Flame, 
  Lightbulb, 
  HelpCircle,
  Code,
  Compass,
  ArrowRight,
  BookOpen,
  Maximize2,
  Minimize2,
  Hash,
  Binary,
  GitBranch,
  Layers,
  ChevronRight,
  Mic,
  MicOff,
  Upload,
  X,
  AlertTriangle,
  Image,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { UserProfile } from "../lib/authService";
import { premiumService } from "../lib/premiumService";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
}

interface AITutorChatProps {
  onLogStudyTime?: (minutes: number) => void;
  user: UserProfile | null;
  activeSubject?: string;
}

const PRESET_TOPICS = [
  {
    icon: Hash,
    label: "Explain a Formula",
    prompt: "Can you explain the mathematical formula for Bayes' Theorem step-by-step, explaining what each variable means and giving a simple real-world application?",
    color: "text-amber-500 bg-amber-50 border-amber-100"
  },
  {
    icon: Binary,
    label: "Solve Numerical Problem",
    prompt: "Solve this physics numerical step-by-step: 'A car starts from rest and accelerates uniformly at 3 m/s² for 8 seconds. What is its final velocity and displacement?' Show all calculations clearly.",
    color: "text-blue-500 bg-blue-50 border-blue-100"
  },
  {
    icon: GitBranch,
    label: "Generate Structural Diagram",
    prompt: "Generate a structural layout or ASCII-art flowchart diagram explaining how a client-server architecture handles a WebSocket connection upgrade step-by-step.",
    color: "text-purple-500 bg-purple-50 border-purple-100"
  },
  {
    icon: Layers,
    label: "Step-by-Step Lesson",
    prompt: "Teach me how Photosynthesis works step-by-step. Start with the light-dependent reactions, then explain the Calvin Cycle, and provide a real-world ecosystem example.",
    color: "text-emerald-500 bg-emerald-50 border-emerald-100"
  }
];

export default function AITutorChat({ onLogStudyTime, activeSubject }: AITutorChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "msg-initial",
      role: "assistant",
      text: "Hello! I am your AI Study Companion. Ask me to explain a concept, teach a topic step-by-step, explain equations, or solve numerical problems with real-world examples! Select an explanation mode below to configure how I break down information.",
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [explanationMode, setExplanationMode] = useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [subject, setSubject] = useState(activeSubject || "General Study");
  
  // Study timer state to track engagement for logged minutes
  const [sessionStartTime, setSessionStartTime] = useState<number>(Date.now());
  const [isMuted, setIsMuted] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- SOLVER WORKSPACE STATE ---
  const [activeMode, setActiveMode] = useState<"chat" | "solver">("chat");
  const [solverText, setSolverText] = useState("");
  const [solverFile, setSolverFile] = useState<File | null>(null);
  const [solverFileBase64, setSolverFileBase64] = useState<string | null>(null);
  const [solverFileMime, setSolverFileMime] = useState<string | null>(null);
  const [isHandwritten, setIsHandwritten] = useState(false);
  const [solverLoading, setSolverLoading] = useState(false);
  const [solverError, setSolverError] = useState<string | null>(null);
  const [solverResult, setSolverResult] = useState<any | null>(null);
  const [activeSolverTab, setActiveSolverTab] = useState<"solution" | "alternatives" | "mistakes" | "practice">("solution");

  // Practice session states
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [userPracticeAnswers, setUserPracticeAnswers] = useState<Record<number, string>>({});
  const [practiceStatus, setPracticeStatus] = useState<Record<number, "checked" | "">>( {});

  // Voice Speech Recognition setup
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      const rec = new SpeechRecognitionClass();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";
      
      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (activeMode === "chat") {
          setInputText(prev => prev ? prev + " " + transcript : transcript);
        } else {
          setSolverText(prev => prev ? prev + " " + transcript : transcript);
        }
        setIsListening(false);
      };

      rec.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, [activeMode]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition is not fully supported in your browser session. Please type your text directly!");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.type.startsWith("image/")) {
        setSolverError("Please upload an image file containing printed or handwritten problems.");
        return;
      }
      setSolverFile(file);
      setSolverError(null);
      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = reader.result as string;
        setSolverFileBase64(resultStr.split(",")[1]);
        setSolverFileMime(file.type);
      };
      reader.onerror = () => {
        setSolverError("Failed to read image file.");
      };
      reader.readAsDataURL(file);
    }
  };

  const removeSolverFile = () => {
    setSolverFile(null);
    setSolverFileBase64(null);
    setSolverFileMime(null);
  };

  const handleSolveProblem = async () => {
    if (!solverText.trim() && !solverFileBase64) {
      setSolverError("Please write out a problem, record your voice, or upload an image/handwritten problem scan.");
      return;
    }

    setSolverLoading(true);
    setSolverError(null);
    setSolverResult(null);

    // Reset practice states
    setRevealedHints({});
    setRevealedAnswers({});
    setUserPracticeAnswers({});
    setPracticeStatus({});

    try {
      const payload = {
        text: solverText,
        base64Data: solverFileBase64,
        mimeType: solverFileMime,
        subject,
        explanationMode
      };

      const res = await fetch("/api/solve-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error("Failed to compile solution. Please check your network or try a clearer prompt.");
      }

      const data = await res.json();
      setSolverResult(data);
      setActiveSolverTab("solution");

      // Log 10 focus minutes
      if (onLogStudyTime) {
        onLogStudyTime(10);
      }
    } catch (err: any) {
      setSolverError(err.message || "An error occurred while compiling the step-by-step solver portfolio.");
    } finally {
      setSolverLoading(false);
    }
  };

  // Auto scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Synchronize incoming subject prop
  useEffect(() => {
    if (activeSubject) {
      setSubject(activeSubject);
    }
  }, [activeSubject]);

  // Handle logging study time when leaving or clicking Log
  const handleLogActiveMinutes = () => {
    if (onLogStudyTime) {
      const elapsedMs = Date.now() - sessionStartTime;
      const minutes = Math.max(Math.round(elapsedMs / 60000), 1);
      onLogStudyTime(minutes);
      setSessionStartTime(Date.now()); // reset timer
      
      // Visual feedback toast
      const toast = document.createElement("div");
      toast.className = "fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-bold px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-indigo-500/20 animate-bounce";
      toast.innerHTML = `⏱️ Logged ${minutes} focus minutes to daily goal!`;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3000);
    }
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMessage: Message = {
      id: `msg-${Date.now()}`,
      role: "user",
      text: textToSend,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setLoading(true);

    try {
      const payload = {
        messages: [...messages, userMessage].map((m) => ({
          role: m.role,
          text: m.text
        })),
        explanationMode,
        subject
      };

      const response = await fetch("/api/chat-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error("Tutor was temporarily disconnected. Please try again.");
      }

      const data = await response.json();
      
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-resp-${Date.now()}`,
          role: "assistant",
          text: data.text,
          timestamp: new Date()
        }
      ]);

      // Sound feedback
      playResponseBeep();

    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          role: "assistant",
          text: `⚠️ **Session Interrupted:** ${err.message || "Failed to reach AI Tutor. Please verify your connection."}`,
          timestamp: new Date()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const playResponseBeep = () => {
    if (isMuted) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5

      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {
      // Ignored
    }
  };

  const handleClearHistory = () => {
    if (confirm("Are you sure you want to clear this active chat thread?")) {
      setMessages([
        {
          id: "msg-initial",
          role: "assistant",
          text: "Let's start fresh! Pick an explanation mode or enter any concept you'd like me to break down.",
          timestamp: new Date()
        }
      ]);
    }
  };

  // Advanced Parser to format mathematical formulas, diagrams, ASCII art, and markdown beautifully
  const renderFormattedText = (rawText: string) => {
    const lines = rawText.split("\n");
    let inCodeBlock = false;
    let codeBlockLines: string[] = [];

    return lines.map((line, idx) => {
      // Handle multi-line code/diagram/ASCII blocks
      if (line.trim().startsWith("```")) {
        if (inCodeBlock) {
          inCodeBlock = false;
          const blockContent = codeBlockLines.join("\n");
          codeBlockLines = [];
          
          // Check if this looks like a diagram/graphical/ASCII flow representation
          const isDiagram = blockContent.includes("[") || blockContent.includes("-") || blockContent.includes("|") || blockContent.includes(">");

          return (
            <div key={idx} className="my-3.5 rounded-2xl overflow-hidden border border-slate-100 shadow-xs">
              <div className="bg-slate-900 px-4 py-1.5 flex items-center justify-between text-[9px] font-mono text-slate-400 font-extrabold tracking-widest uppercase">
                <span>{isDiagram ? "STRUCTURE DIAGRAM FLOW" : "CODE INTERACTIVE"}</span>
                <Code className="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <pre className={`p-4 bg-slate-950 text-emerald-400 text-xs font-mono overflow-x-auto whitespace-pre leading-relaxed ${
                isDiagram ? "bg-slate-900 border-l-4 border-indigo-500 text-slate-100" : ""
              }`}>
                <code>{blockContent}</code>
              </pre>
            </div>
          );
        } else {
          inCodeBlock = true;
          return null;
        }
      }

      if (inCodeBlock) {
        codeBlockLines.push(line);
        return null;
      }

      // Handle simple list bullet points
      if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
        const textOnly = line.trim().substring(2);
        return (
          <li key={idx} className="ml-5 list-disc text-slate-700 text-xs my-1 pl-1 leading-relaxed">
            {parseInlineStyling(textOnly)}
          </li>
        );
      }

      // Handle numbered points
      const numberMatch = line.trim().match(/^(\d+)\.\s(.*)/);
      if (numberMatch) {
        return (
          <div key={idx} className="flex gap-2 text-xs text-slate-700 my-1.5 leading-relaxed pl-1">
            <span className="font-mono font-bold text-indigo-600 bg-indigo-50/50 w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px]">
              {numberMatch[1]}
            </span>
            <span className="flex-1 pt-0.5">{parseInlineStyling(numberMatch[2])}</span>
          </div>
        );
      }

      // Handle header sizes
      if (line.trim().startsWith("### ")) {
        return (
          <h4 key={idx} className="text-xs font-black text-slate-900 mt-4 mb-1.5 pl-1 flex items-center gap-1.5 border-l-2 border-indigo-500">
            {parseInlineStyling(line.trim().substring(4))}
          </h4>
        );
      }
      if (line.trim().startsWith("## ")) {
        return (
          <h3 key={idx} className="text-sm font-black text-slate-950 mt-5 mb-2 pl-1 border-b border-slate-100 pb-1">
            {parseInlineStyling(line.trim().substring(3))}
          </h3>
        );
      }

      // Handle blockquotes / formula highlights
      if (line.trim().startsWith("> ")) {
        return (
          <div key={idx} className="my-3 pl-4 py-2 bg-slate-50 border-l-3 border-amber-400 rounded-r-xl text-xs text-slate-800 font-medium italic leading-relaxed">
            {parseInlineStyling(line.trim().substring(2))}
          </div>
        );
      }

      // Default paragraph layout
      if (line.trim() === "") return <div key={idx} className="h-2.5" />;
      return (
        <p key={idx} className="text-xs text-slate-700 my-1.5 leading-relaxed">
          {parseInlineStyling(line)}
        </p>
      );
    }).filter(el => el !== null);
  };

  // Quick parser helper for inline **bold** and `code` markers
  const parseInlineStyling = (text: string) => {
    // Regex for bold text: **some text**
    const parts = text.split(/(\*\*.*?\*\*|`.*?`)/);
    return parts.map((part, pIdx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={pIdx} className="font-black text-slate-950">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return <code key={pIdx} className="font-mono px-1.5 py-0.5 bg-slate-100 text-indigo-600 rounded-md text-[10px] font-bold">{part.slice(1, -1)}</code>;
      }
      return part;
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in text-left" id="ai-tutor-chat-panel">
      
      {/* Sidebar Controls Column */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-50">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">AI Academic Tutor</h2>
              <p className="text-[10px] text-slate-400 font-mono">24/7 INTERACTIVE LEARNING</p>
            </div>
          </div>

          {/* Configuration input for active syllabus/subject */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Academic Subject
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g. Physics, Calculus, AI, World History"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50/50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 transition-all font-semibold outline-none text-slate-800"
              />
            </div>
          </div>

          {/* Core Explanation Mode Selection */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Explanation Depth Mode
            </label>
            <div className="flex flex-col gap-2">
              {[
                { 
                  id: "Beginner", 
                  label: "Beginner", 
                  desc: "Ideal analogies, clear terminology, kid-friendly clarity" 
                },
                { 
                  id: "Intermediate", 
                  label: "Intermediate", 
                  desc: "Standard academic detail, robust step-by-step logic" 
                },
                { 
                  id: "Advanced", 
                  label: "Advanced", 
                  desc: "Mathematical proofs, rigorous derivations, advanced concepts" 
                }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setExplanationMode(item.id as any)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    explanationMode === item.id
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                      : "bg-slate-50/70 border-slate-100 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold leading-none">{item.label}</span>
                    {explanationMode === item.id && <Check className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <span className={`text-[9px] block mt-1.5 leading-snug ${
                    explanationMode === item.id ? "text-indigo-100" : "text-slate-400"
                  }`}>
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Study progress logger */}
          <div className="bg-indigo-50/30 border border-indigo-100/30 rounded-2xl p-4.5 space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" />
              <span className="text-xs font-bold text-slate-800">Tutor Focus Session</span>
            </div>
            <p className="text-[10px] text-slate-500 leading-normal pl-0.5">
              Spending active time conversing with your tutor counts towards daily progress metrics. Make sure to log your work!
            </p>
            <button
              onClick={handleLogActiveMinutes}
              className="w-full py-1.5 px-3 bg-white hover:bg-slate-50 border border-indigo-100/80 rounded-xl text-[10px] font-bold text-indigo-700 cursor-pointer shadow-2xs transition-all flex items-center justify-center gap-1.5"
            >
              ⏱️ Log Tutor Time Now
            </button>
          </div>
        </div>

        {/* Preset Prompt Buttons */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-3.5">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block pl-0.5">
              Quick Subject Prompts
            </span>
            <span className="text-[9px] text-slate-400 block pl-0.5 mt-0.5">
              Click any option below to instantly query the AI tutor
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {PRESET_TOPICS.map((preset, idx) => {
              const PresetIcon = preset.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(preset.prompt)}
                  className="p-3 text-left border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/10 rounded-xl cursor-pointer transition-all flex items-start gap-3"
                >
                  <div className={`p-1.5 rounded-lg shrink-0 border ${preset.color}`}>
                    <PresetIcon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-800 block">
                      {preset.label}
                    </span>
                    <span className="text-[9px] text-slate-400 block line-clamp-1 mt-0.5">
                      {preset.prompt}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Chat Thread Column */}
      <div className="lg:col-span-8 flex flex-col h-[680px] bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-xs">
        
        {/* Chat Header Status with switcher pills */}
        <div className="bg-slate-50/80 border-b border-slate-100 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-8 h-8 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-black text-xs">
                {activeMode === "chat" ? "💬" : "🎓"}
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-slate-900 block leading-tight">
                {activeMode === "chat" ? "Academic Tutor Companion" : "Academic Problem Solver"}
              </span>
              <span className="text-[10px] text-slate-500 leading-none flex items-center gap-1 font-medium mt-0.5">
                Active: <strong className="text-indigo-600 font-bold">{subject}</strong> • Mode: <strong className="text-indigo-600 font-bold">{explanationMode}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Pill Switcher */}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/50">
              <button
                onClick={() => setActiveMode("chat")}
                className={`px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeMode === "chat"
                    ? "bg-white text-indigo-600 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Chat
              </button>
              <button
                onClick={() => setActiveMode("solver")}
                className={`px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeMode === "solver"
                    ? "bg-white text-indigo-600 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Step-by-Step Solver
              </button>
            </div>

            {activeMode === "chat" && (
              <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  title={isMuted ? "Unmute message chime" : "Mute message chime"}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer transition-all"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>

                <button
                  onClick={handleClearHistory}
                  title="Wipe conversation thread"
                  className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-slate-100 rounded-lg cursor-pointer transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Inner Panel View */}
        {activeMode === "chat" ? (
          <>
            {/* Scrollable Message History Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FDFDFF]">
              <AnimatePresence initial={false}>
                {messages.map((message) => {
                  const isAI = message.role === "assistant";
                  return (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex gap-3 max-w-[85%] ${isAI ? "mr-auto text-left" : "ml-auto flex-row-reverse text-left"}`}
                    >
                      {/* Avatar bubble */}
                      <div className={`w-7.5 h-7.5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                        isAI 
                          ? "bg-indigo-50 text-indigo-600 border border-indigo-100" 
                          : "bg-slate-900 text-white"
                      }`}>
                        {isAI ? "AI" : "ME"}
                      </div>

                      {/* Bubble content */}
                      <div className="space-y-1">
                        <div className={`p-4.5 rounded-2xl ${
                          isAI 
                            ? "bg-white border border-slate-100 text-slate-800 shadow-2xs" 
                            : "bg-indigo-600 text-white rounded-tr-none"
                        }`}>
                          {isAI ? (
                            <div className="space-y-2">
                              {renderFormattedText(message.text)}
                            </div>
                          ) : (
                            <p className="text-xs font-semibold leading-relaxed whitespace-pre-wrap">{message.text}</p>
                          )}
                        </div>

                        <span className="text-[8px] font-mono text-slate-400 pl-1 block">
                          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* Typing Loading indicator */}
              {loading && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3 max-w-[60%] mr-auto"
                >
                  <div className="w-7.5 h-7.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center text-[10px] font-bold shrink-0">
                    AI
                  </div>
                  <div className="bg-slate-50 border border-slate-100 text-slate-500 p-4.5 rounded-2xl text-xs flex items-center gap-2.5">
                    <span className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </span>
                    <span className="text-[10px] font-mono tracking-widest uppercase font-extrabold text-indigo-600/70">
                      AI is breaking down topic...
                    </span>
                  </div>
                </motion.div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Input Text Form Footer with voice option */}
            <div className="bg-white border-t border-slate-100 p-4 flex gap-2.5 items-center shrink-0">
              <button
                type="button"
                onClick={toggleListening}
                title={isListening ? "Stop listening" : "Start voice dictation"}
                className={`p-3 rounded-xl border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  isListening
                    ? "bg-red-500 text-white border-red-500 animate-pulse"
                    : "bg-slate-50 text-slate-400 border-slate-100 hover:text-indigo-600 hover:border-indigo-100"
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4 text-indigo-500" />}
              </button>

              <input
                type="text"
                placeholder={isListening ? "Listening to your voice..." : "Ask standard questions, request diagrams, formulas, or numerical solves..."}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(inputText);
                  }
                }}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 outline-none font-semibold text-slate-800"
              />

              <button
                onClick={() => handleSendMessage(inputText)}
                disabled={!inputText.trim() || loading}
                className="p-3.5 bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 rounded-xl cursor-pointer transition-all shadow-xs flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          /* MULTIMODAL STEP-BY-STEP SOLVER WORKSPACE */
          <div className="flex-1 overflow-y-auto p-6 bg-[#FDFDFF] space-y-5 flex flex-col">
            {!solverResult && !solverLoading && (
              <div className="space-y-5 my-auto max-w-xl mx-auto w-full py-2">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto shadow-2xs border border-indigo-100/30">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">Academic Problem Solver</h3>
                  <p className="text-xs text-slate-400">
                    Submit printed text, upload messy handwritten problem notes, or speak using dictation. The AI builds a structured portfolio of explanations.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Problem Input Textarea */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
                      Describe your problem (or use voice)
                    </label>
                    <div className="relative">
                      <textarea
                        rows={4}
                        placeholder="Type a mathematical formula, word scenario, chemical reaction, or topic question to solve step-by-step..."
                        value={solverText}
                        onChange={(e) => setSolverText(e.target.value)}
                        className="w-full p-4 pr-14 bg-slate-50 border border-slate-100 rounded-2xl text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 outline-none font-semibold text-slate-800 resize-none leading-relaxed"
                      />
                      
                      {/* Voice microphone overlay inside textarea */}
                      <button
                        type="button"
                        onClick={toggleListening}
                        className={`absolute right-3.5 bottom-3.5 p-2 rounded-xl transition-all shadow-2xs border flex items-center justify-center cursor-pointer ${
                          isListening
                            ? "bg-red-500 text-white border-red-500 animate-pulse"
                            : "bg-white hover:bg-slate-50 text-slate-400 hover:text-indigo-600 border-slate-100"
                        }`}
                        title="Voice Dictate Problem"
                      >
                        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-indigo-500" />}
                      </button>
                    </div>
                  </div>

                  {/* Multimodal File Upload for Images or Handwritten Problems */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
                      Upload Problem Image (Printed text or Handwritten notes)
                    </label>
                    
                    {!solverFile ? (
                      <div className="border border-dashed border-slate-200 hover:border-indigo-300 rounded-2xl p-6 text-center hover:bg-slate-50/50 transition-all relative overflow-hidden group">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        />
                        <Upload className="w-6 h-6 text-indigo-500 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                        <p className="text-xs font-bold text-slate-700">Drag & drop or browse a problem image</p>
                        <p className="text-[9px] text-slate-400 mt-1 font-mono uppercase tracking-widest">
                          Supports JPEG, PNG, WEBP problem clips
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3.5 bg-indigo-50/20 border border-indigo-100/30 rounded-2xl animate-fade-in">
                        <div className="flex items-center gap-3 truncate">
                          <div className="w-10 h-10 bg-indigo-100/50 rounded-xl flex items-center justify-center shrink-0 text-indigo-600 border border-indigo-200/20">
                            <Image className="w-5 h-5" />
                          </div>
                          <div className="text-left truncate">
                            <p className="text-xs font-bold text-slate-800 truncate max-w-[280px]">{solverFile.name}</p>
                            <p className="text-[9px] text-indigo-600 font-mono tracking-wider font-extrabold uppercase">ATTACHED SCREENSHOT</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={removeSolverFile}
                          className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-all cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Handwriting toggle */}
                  <div className="flex items-center justify-between px-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isHandwritten}
                        onChange={(e) => setIsHandwritten(e.target.checked)}
                        className="rounded border-slate-200 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-600">Scan as messy handwritten script</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono uppercase font-bold">Optimized for OCR</span>
                  </div>

                  {solverError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 flex items-start gap-2 animate-fade-in">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="font-semibold">{solverError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSolveProblem}
                    className="w-full py-3 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs tracking-wide shadow-xs hover:shadow-md cursor-pointer transition-all flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    Solve Step-by-Step Now
                  </button>
                </div>
              </div>
            )}

            {/* Loading whiteboard simulation */}
            {solverLoading && (
              <div className="flex-1 flex flex-col items-center justify-center space-y-6 max-w-md mx-auto py-12 text-center my-auto">
                <div className="relative">
                  <div className="absolute inset-0 bg-indigo-500/15 rounded-full blur-xl animate-ping scale-75" />
                  <div className="w-16 h-16 bg-gradient-to-tr from-indigo-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg text-white font-bold text-lg relative border border-white/10">
                    <Sparkles className="w-7 h-7 animate-pulse" />
                  </div>
                </div>
                
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-800">Whiteboard Formulation Active...</h4>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                    AI is scanning your attachments, isolating values, and drawing out the educational curriculum steps. This might take 5-10 seconds.
                  </p>
                </div>

                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-600 h-full w-2/3 rounded-full animate-pulse" />
                </div>

                <div className="flex flex-col gap-2 text-left font-mono text-[9px] text-slate-400 bg-slate-50 border border-slate-100 rounded-xl p-3.5 w-full">
                  <div className="flex items-center gap-1.5 text-indigo-600 font-extrabold uppercase">
                    <span className="w-1 h-1 bg-indigo-600 rounded-full animate-ping" />
                    <span>Compile stream:</span>
                  </div>
                  <div>• [OK] File parsed: {solverFile ? "Multimodal OCR scanning" : "Raw text query recognized"}</div>
                  <div>• [OK] Connecting to Google GenAI server (gemini-3.5-flash)</div>
                  <div>• [OK] Recommending alternative methods and common pitfalls...</div>
                </div>
              </div>
            )}

            {/* Structured solution result viewer */}
            {solverResult && !solverLoading && (
              <div className="flex-grow flex flex-col h-full space-y-5 animate-fade-in">
                {/* Detected Problem Summary Banner */}
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold font-mono tracking-widest text-indigo-600 uppercase">PROBLEM STATEMENT</span>
                    <p className="text-xs font-bold text-slate-800 leading-normal line-clamp-2">
                      {solverResult.detectedProblemText}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSolverResult(null);
                      setSolverText("");
                      removeSolverFile();
                    }}
                    className="py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-extrabold text-indigo-700 shadow-2xs shrink-0 cursor-pointer transition-all self-start sm:self-center"
                  >
                    Solve Another
                  </button>
                </div>

                {/* Tab selector row */}
                <div className="flex border-b border-slate-100 shrink-0 overflow-x-auto gap-4 no-scrollbar">
                  {[
                    { id: "solution", label: "💡 Step-by-Step", count: solverResult.solutionSteps?.length },
                    { id: "alternatives", label: "🔄 Alternative Methods", count: solverResult.alternativeMethods?.length },
                    { id: "mistakes", label: "⚠️ Common Mistakes", count: solverResult.commonMistakes?.length },
                    { id: "practice", label: "📝 Practice Drills", count: solverResult.practiceQuestions?.length }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveSolverTab(tab.id as any)}
                      className={`pb-2.5 px-1.5 text-xs font-extrabold tracking-wide border-b-2 cursor-pointer transition-all shrink-0 flex items-center gap-1.5 ${
                        activeSolverTab === tab.id
                          ? "border-indigo-600 text-indigo-600 font-black"
                          : "border-transparent text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          activeSolverTab === tab.id ? "bg-indigo-50 text-indigo-700" : "bg-slate-50 text-slate-400"
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Sub-tab dynamic panels */}
                <div className="flex-1 overflow-y-auto min-h-0 text-left pr-1.5 space-y-4">
                  {/* STEP-BY-STEP SOLUTION PANEL */}
                  {activeSolverTab === "solution" && (
                    <div className="space-y-4 pl-1.5 animate-fade-in">
                      {solverResult.solutionSteps?.map((step: any, idx: number) => (
                        <div key={idx} className="relative flex gap-4">
                          {/* Timeline bar and indicator */}
                          <div className="flex flex-col items-center">
                            <div className="w-7 h-7 rounded-full bg-indigo-50 border-2 border-indigo-500 flex items-center justify-center font-mono font-black text-xs text-indigo-700 shrink-0">
                              {step.stepNumber || idx + 1}
                            </div>
                            {idx < solverResult.solutionSteps.length - 1 && (
                              <div className="w-0.5 bg-slate-100 flex-1 my-1" />
                            )}
                          </div>
                          
                          {/* Step description card */}
                          <div className="flex-1 bg-white border border-slate-100 rounded-2xl p-4 shadow-3xs space-y-2">
                            <h4 className="text-xs font-extrabold text-slate-900 leading-tight">
                              {step.title}
                            </h4>
                            <div className="text-xs text-slate-600 leading-relaxed">
                              {renderFormattedText(step.explanation)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* ALTERNATIVE METHODS PANEL */}
                  {activeSolverTab === "alternatives" && (
                    <div className="space-y-4 animate-fade-in">
                      {solverResult.alternativeMethods?.map((method: any, idx: number) => (
                        <div key={idx} className="bg-white border border-slate-100 rounded-2xl p-4.5 shadow-3xs space-y-2 flex gap-4">
                          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 flex items-center justify-center shrink-0">
                            <ChevronRight className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-extrabold text-slate-900">{method.methodName}</h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {method.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* COMMON MISTAKES PANEL */}
                  {activeSolverTab === "mistakes" && (
                    <div className="space-y-4 animate-fade-in">
                      {solverResult.commonMistakes?.map((item: any, idx: number) => (
                        <div key={idx} className="bg-amber-50/10 border border-amber-100/60 rounded-2xl p-4.5 space-y-3 shadow-3xs">
                          <div className="flex items-center gap-2 text-amber-600">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <h4 className="text-xs font-extrabold">{item.mistake}</h4>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-1">
                            <div className="p-3 bg-red-50/30 border border-red-100/30 rounded-xl">
                              <span className="text-[9px] font-bold font-mono text-red-500 block uppercase mb-1">⚠️ PITFALL / TRAIN OF THOUGHT</span>
                              <p className="text-xs text-slate-600 leading-relaxed">Typical error or shortcut calculation traps to steer clear of.</p>
                            </div>
                            <div className="p-3 bg-emerald-50/20 border border-emerald-100/30 rounded-xl">
                              <span className="text-[9px] font-bold font-mono text-emerald-600 block uppercase mb-1">✅ CORRECT STRATEGY</span>
                              <p className="text-xs text-slate-700 font-semibold leading-relaxed">{item.correction}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* PRACTICE DRILLS PANEL */}
                  {activeSolverTab === "practice" && (
                    <div className="space-y-5 animate-fade-in">
                      {solverResult.practiceQuestions?.map((question: any, idx: number) => (
                        <div key={idx} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-3xs space-y-4 text-left">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[9px] font-black font-mono px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md border border-indigo-100">PRACTICE DRILL {idx + 1}</span>
                            </div>
                            <p className="text-xs font-bold text-slate-800 leading-normal">
                              {question.question}
                            </p>
                          </div>

                          {/* Student practice entry input */}
                          <div className="space-y-2">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Type your formulation or solution to verify..."
                                value={userPracticeAnswers[idx] || ""}
                                onChange={(e) => {
                                  setUserPracticeAnswers(prev => ({ ...prev, [idx]: e.target.value }));
                                  setPracticeStatus(prev => ({ ...prev, [idx]: "" }));
                                }}
                                className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                              />
                              <button
                                onClick={() => {
                                  if (!(userPracticeAnswers[idx] || "").trim()) {
                                    alert("Please write your answer in the box first!");
                                    return;
                                  }
                                  setPracticeStatus(prev => ({ ...prev, [idx]: "checked" }));
                                }}
                                className="px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer hover:bg-slate-800 transition-all"
                              >
                                Submit Answer
                              </button>
                            </div>

                            {/* Response status for student checks */}
                            {practiceStatus[idx] === "checked" && (
                              <div className="p-3 bg-indigo-50/50 border border-indigo-100/50 rounded-xl flex items-center gap-2 text-xs text-indigo-800 font-semibold">
                                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                                <span>Answer logged! Toggle the model answer key button to self-evaluate.</span>
                              </div>
                            )}
                          </div>

                          {/* Reveal buttons block */}
                          <div className="flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              onClick={() => setRevealedHints(prev => ({ ...prev, [idx]: !prev[idx] }))}
                              className="py-1.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200/60 rounded-xl text-[10px] font-bold text-slate-600 flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>{revealedHints[idx] ? "Hide Tip" : "Show Hint"}</span>
                            </button>
                            
                            <button
                              type="button"
                              onClick={() => setRevealedAnswers(prev => ({ ...prev, [idx]: !prev[idx] }))}
                              className="py-1.5 px-3 bg-slate-50 hover:bg-indigo-50 border border-indigo-100/20 rounded-xl text-[10px] font-bold text-indigo-700 flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <HelpCircle className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                              <span>{revealedAnswers[idx] ? "Hide Solution" : "Reveal Model Answer"}</span>
                            </button>
                          </div>

                          {/* Slide down hint */}
                          {revealedHints[idx] && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="p-3.5 bg-amber-50/40 border border-amber-100/50 rounded-xl text-xs text-amber-900 leading-relaxed flex items-start gap-2"
                            >
                              <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold">Tip: </span>
                                <span>{question.hint}</span>
                              </div>
                            </motion.div>
                          )}

                          {/* Slide down answer key */}
                          {revealedAnswers[idx] && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="p-3.5 bg-indigo-50/30 border border-indigo-100/30 rounded-xl text-xs text-slate-800 leading-relaxed flex items-start gap-2.5"
                            >
                              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-mono text-[9px] font-bold text-indigo-600 block uppercase mb-1">MODEL KEY & EXPLANATION</span>
                                <span className="font-bold text-slate-900">{question.answerKey}</span>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

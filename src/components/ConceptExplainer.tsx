/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { ConceptExplanation, ExplanationLevel } from "../types";
import { 
  Sparkles, 
  BookOpen, 
  Volume2, 
  VolumeX, 
  HelpCircle, 
  CheckCircle, 
  ArrowRight, 
  Flame,
  Lightbulb,
  CornerDownRight
} from "lucide-react";
import { motion } from "motion/react";

interface ConceptExplainerProps {
  onLogStudyTime: (minutes: number) => void;
}

export default function ConceptExplainer({ onLogStudyTime }: ConceptExplainerProps) {
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<ExplanationLevel>("child");
  const [explanation, setExplanation] = useState<ConceptExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active Recall Study Helpers
  const [userAnswers, setUserAnswers] = useState<{ [qIdx: number]: string }>({});
  const [revealedAnswers, setRevealedAnswers] = useState<{ [qIdx: number]: boolean }>({});

  // Text-To-Speech state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [synth, setSynth] = useState<SpeechSynthesis | null>(null);
  const [utterance, setUtterance] = useState<SpeechSynthesisUtterance | null>(null);

  // Tracks time spent looking at explanation to auto-increment log time!
  const [startTime, setStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      setSynth(window.speechSynthesis);
    }
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // When a concept is explained, start a timer to measure study time
  useEffect(() => {
    if (explanation) {
      setStartTime(Date.now());
    } else {
      setStartTime(null);
    }
  }, [explanation]);

  // Log study time when leaving or closing the current explanation
  const handleLogActiveSession = () => {
    if (startTime) {
      const minutes = Math.max(Math.round((Date.now() - startTime) / 60000), 1);
      onLogStudyTime(minutes);
      setStartTime(Date.now()); // Reset timer
      
      // Temporary alert/notification info
      const notification = document.createElement("div");
      notification.className = "fixed bottom-4 right-4 bg-slate-800 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-lg z-50 animate-bounce";
      notification.innerText = `⏱️ Logged ${minutes} min of concept research progress!`;
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    }
  };

  const handleExplain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setError("Please input a concept, term, or topic to explain.");
      return;
    }
    setError(null);
    setLoading(true);
    setExplanation(null);
    setUserAnswers({});
    setRevealedAnswers({});

    // Stop speaking if active
    if (synth) {
      synth.cancel();
      setIsSpeaking(false);
    }

    try {
      const response = await fetch("/api/explain-concept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, level }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to simplify concept on server.");
      }

      const data = await response.json();
      setExplanation({
        topic: data.topic || topic,
        level,
        explanationText: data.explanationText || "",
        keyTakeaways: data.keyTakeaways || [],
        analogies: data.analogies || [],
        suggestedReviewQuestions: data.suggestedReviewQuestions || [],
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Could not reach AI Simplifier. Please check backend status.");
    } finally {
      setLoading(false);
    }
  };

  // Speaks explanation out loud
  const toggleSpeech = () => {
    if (!synth || !explanation) return;

    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }

    const textToSpeak = `Topic: ${explanation.topic}. ${explanation.explanationText}. Key takeaways are: ${explanation.keyTakeaways.join(". ")}`;
    const newUtterance = new SpeechSynthesisUtterance(textToSpeak);
    newUtterance.onend = () => setIsSpeaking(false);
    newUtterance.onerror = () => setIsSpeaking(false);
    
    // Select a pleasant voice if available
    const voices = synth.getVoices();
    const englishVoice = voices.find(v => v.lang.startsWith("en") && v.name.includes("Google")) || voices.find(v => v.lang.startsWith("en"));
    if (englishVoice) {
      newUtterance.voice = englishVoice;
    }

    setUtterance(newUtterance);
    setIsSpeaking(true);
    synth.speak(newUtterance);
  };

  const handleToggleReveal = (qIdx: number) => {
    setRevealedAnswers((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in" id="concept-explainer-section">
      {/* Configuration column */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">Concept Simplifier</h2>
          </div>

          <form onSubmit={handleExplain} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Topic or Complex Concept
              </label>
              <input
                type="text"
                placeholder="e.g. Quantum Entanglement, WebSockets"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50/50 border border-slate-100 rounded-xl focus:outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 text-xs transition-all outline-none"
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2.5">
                Pedagogical Strategy Level
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "child", title: "Childlike", desc: "For five-year-olds" },
                  { id: "analogy", title: "Vivid Analogy", desc: "Metaphors first" },
                  { id: "visual", title: "Visual Mindmap", desc: "Outlines & links" },
                  { id: "deepdive", title: "Deep Dive", desc: "Formulas & code" },
                ].map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLevel(l.id as ExplanationLevel)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      level === l.id
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                        : "bg-slate-50 border-slate-200/50 text-slate-700 hover:bg-slate-100/50"
                    }`}
                  >
                    <p className={`text-xs font-bold ${level === l.id ? "text-white" : "text-slate-800"}`}>
                      {l.title}
                    </p>
                    <span className={`text-[9px] block mt-0.5 ${level === l.id ? "text-indigo-100" : "text-slate-400"}`}>
                      {l.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs border border-red-100">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-900 text-white rounded-full hover:bg-slate-800 disabled:bg-slate-400 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Simplifying Complexities...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
                  Simplify Concept
                </>
              )}
            </button>
          </form>
        </div>
      </div>
      {/* Presentation column */}
      <div className="lg:col-span-8">
        {explanation ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-8 shadow-sm space-y-6 animate-fade-in">
            {/* Header / Tools */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-5">
              <div>
                <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full uppercase tracking-widest font-mono">
                  Level: {explanation.level === "child" ? "Like I'm 5" : explanation.level === "analogy" ? "Analogy Metaphor" : explanation.level === "visual" ? "Visual Flow" : "Academic deep dive"}
                </span>
                <h1 className="text-xl font-bold text-slate-950 mt-1.5 tracking-tight">
                  {explanation.topic}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSpeech}
                  title="Speak explanation"
                  className={`p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    isSpeaking
                      ? "bg-red-50 border-red-200 text-red-600 hover:bg-red-100/70"
                      : "bg-slate-50 border-slate-150 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {isSpeaking ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5" />}
                </button>
                <button
                  onClick={handleLogActiveSession}
                  className="py-1.5 px-4.5 border border-slate-150 rounded-full hover:bg-slate-50 text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  ⏱️ Log Study Time
                </button>
              </div>
            </div>

            {/* Core Explanation */}
            <div className="prose max-w-none text-slate-700 text-sm leading-relaxed space-y-4">
              <div className="whitespace-pre-wrap leading-relaxed font-sans bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
                {explanation.explanationText}
              </div>
            </div>

            {/* Analogies Section */}
            {explanation.analogies.length > 0 && (
              <div className="bg-amber-50/35 border border-amber-100/80 rounded-2xl p-5 space-y-2.5">
                <h3 className="text-[10px] font-bold text-amber-800 flex items-center gap-1.5 uppercase tracking-widest font-mono">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  Conceptual Analogy Map
                </h3>
                <ul className="space-y-2 text-xs text-amber-950/90 pl-1">
                  {explanation.analogies.map((metaphor, mIdx) => (
                    <li key={mIdx} className="flex gap-2 leading-relaxed">
                      <CornerDownRight className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
                      <span>{metaphor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Key Takeaways */}
            <div className="space-y-3">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono flex items-center gap-1">
                <Flame className="w-4 h-4 text-orange-500" />
                Key Takeaways
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {explanation.keyTakeaways.map((takeaway, tIdx) => (
                  <div
                    key={tIdx}
                    className="p-4 border border-slate-100 bg-slate-50/20 rounded-2xl text-xs text-slate-600 flex items-start gap-2.5 leading-relaxed"
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{takeaway}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Recall Review Questions */}
            {explanation.suggestedReviewQuestions.length > 0 && (
              <div className="border-t border-slate-100 pt-6 space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-indigo-500" />
                  Self-Test Recall Challenge
                </h3>
                <div className="space-y-4">
                  {explanation.suggestedReviewQuestions.map((question, qIdx) => (
                    <div key={qIdx} className="bg-slate-50/30 p-5 border border-slate-100 rounded-2xl space-y-3">
                      <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                        Q{qIdx + 1}: {question}
                      </p>
                      <div className="space-y-2">
                        <textarea
                          placeholder="Draft your response here to reinforce retention..."
                          value={userAnswers[qIdx] || ""}
                          onChange={(e) =>
                            setUserAnswers((prev) => ({ ...prev, [qIdx]: e.target.value }))
                          }
                          className="w-full h-16 px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:border-indigo-500 text-xs bg-white resize-none outline-none"
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 font-medium">
                            Active recall increases retention by up to 150%!
                          </span>
                          <button
                            onClick={() => handleToggleReveal(qIdx)}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer flex items-center gap-1"
                          >
                            {revealedAnswers[qIdx] ? "Hide Solution Note" : "Check AI Concept Answer"}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {revealedAnswers[qIdx] && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl text-xs text-indigo-900 mt-2 leading-relaxed whitespace-pre-line"
                        >
                          <span className="font-bold block mb-1">AI Solution Framework:</span>
                          This question reinforces understanding that {explanation.keyTakeaways[qIdx % explanation.keyTakeaways.length] || "the concept has multiple integrated components"}. Ensure your draft notes includes the key term: "{explanation.topic}".
                        </motion.div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-sm flex flex-col items-center justify-center space-y-4">
            <div className="p-4 bg-indigo-50/70 text-indigo-600 rounded-full animate-pulse">
              <BookOpen className="w-8 h-8" />
            </div>
            <div className="max-w-md">
              <h2 className="text-lg font-bold text-slate-900 mb-1">AI Pedagogical Simplifier</h2>
              <p className="text-xs text-slate-500 leading-relaxed font-normal">
                Type in any intimidating, complex topic, pick your learning style (e.g. analogical or kid-friendly explanation), and let the study buddy break it down cleanly.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

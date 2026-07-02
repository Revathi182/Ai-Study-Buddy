/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { Quiz, QuizQuestion, QuestionType } from "../types";
import { 
  Sparkles, 
  BookOpen, 
  HelpCircle, 
  Check, 
  X, 
  AlertCircle, 
  GraduationCap, 
  RefreshCw,
  Award,
  BookMarked,
  FileText,
  UploadCloud,
  CheckCircle,
  FileDown,
  Info,
  ListChecks,
  Compass,
  Search,
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface QuizGeneratorProps {
  onLogQuizScore: (score: number) => void;
}

type SourceTab = "paste" | "upload" | "topic" | "subject";

export default function QuizGenerator({ onLogQuizScore }: QuizGeneratorProps) {
  // Input settings states
  const [activeSourceTab, setActiveSourceTab] = useState<SourceTab>("paste");
  
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionType, setQuestionType] = useState<QuestionType | "mix">("mix");

  // File Upload states
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFileBase64, setUploadedFileBase64] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // App running states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active Quiz running states
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<{ [qId: string]: string }>({});
  const [shortAnswers, setShortAnswers] = useState<{ [qId: string]: string }>({});
  const [longAnswers, setLongAnswers] = useState<{ [qId: string]: string }>({});
  const [fillAnswers, setFillAnswers] = useState<{ [qId: string]: string }>({});
  
  // Match the Following states: selectedMatches[questionId][leftTerm] = rightTerm
  const [selectedMatches, setSelectedMatches] = useState<{ [qId: string]: { [left: string]: string } }>({});
  const [shuffledMatchOptions, setShuffledMatchOptions] = useState<{ [qId: string]: string[] }>({});

  const [submitted, setSubmitted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [calculatedScore, setCalculatedScore] = useState<number | null>(null);

  // Helper to convert file to Base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const resultStr = reader.result as string;
        const base64 = resultStr.split(",")[1];
        resolve(base64);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleFile = async (file: File) => {
    if (!file) return;
    
    // Check extension
    const validExtensions = ["pdf", "docx", "pptx", "ppt", "txt", "jpg", "jpeg", "png", "webp"];
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !validExtensions.includes(ext)) {
      setError("Unsupported file format. Please upload PDF, DOCX, PPTX, TXT, or Image.");
      return;
    }

    // Size limit 20MB
    if (file.size > 20 * 1024 * 1024) {
      setError("File exceeds maximum 20MB limit.");
      return;
    }

    setError(null);
    setUploadedFile(file);
    try {
      const base64 = await fileToBase64(file);
      setUploadedFileBase64(base64);
    } catch (err) {
      console.error(err);
      setError("Failed to process uploaded file.");
    }
  };

  const removeUploadedFile = () => {
    setUploadedFile(null);
    setUploadedFileBase64(null);
    setError(null);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  };

  // Build Quiz generation payload
  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate based on selected tab
    if (activeSourceTab === "paste" && !notes.trim()) {
      setError("Please paste textbook notes context to generate questions.");
      return;
    }
    if (activeSourceTab === "upload" && !uploadedFileBase64) {
      setError("Please upload a study document (PDF, DOC, Slides, or Image) first.");
      return;
    }
    if (activeSourceTab === "topic" && !topic.trim()) {
      setError("Please type an individual topic name.");
      return;
    }
    if (activeSourceTab === "subject" && !subject.trim()) {
      setError("Please specify an educational subject name.");
      return;
    }

    setLoading(true);
    setActiveQuiz(null);
    setSelectedAnswers({});
    setShortAnswers({});
    setLongAnswers({});
    setFillAnswers({});
    setSelectedMatches({});
    setShuffledMatchOptions({});
    setSubmitted(false);
    setCalculatedScore(null);
    setCorrectCount(0);
    setWrongCount(0);

    try {
      const payload: any = {
        questionCount,
        questionType,
        difficulty
      };

      if (activeSourceTab === "paste") {
        payload.notes = notes;
      } else if (activeSourceTab === "upload") {
        payload.base64Data = uploadedFileBase64;
        payload.mimeType = uploadedFile?.type || "application/octet-stream";
        payload.fileName = uploadedFile?.name;
      } else if (activeSourceTab === "topic") {
        payload.topic = topic;
      } else if (activeSourceTab === "subject") {
        payload.subject = subject;
      }

      const response = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to generate study quiz.");
      }

      const rawQuiz = await response.json();
      
      const enrichedQuestions: QuizQuestion[] = (rawQuiz.questions || []).map((q: any, idx: number) => ({
        id: `q-${Date.now()}-${idx}`,
        text: q.text || "Comprehension Check",
        type: q.type || "multiple-choice",
        options: q.options || [],
        pairs: q.pairs || [],
        correctAnswer: q.correctAnswer || "",
        explanation: q.explanation || "Self recall note",
      }));

      // Pre-shuffle matching options to prevent reshuffling on every select change
      const matchingOptionsMap: { [qId: string]: string[] } = {};
      enrichedQuestions.forEach((q) => {
        if (q.type === "match-following" && q.pairs && q.pairs.length > 0) {
          const rights = q.pairs.map((p) => p.right);
          // Simple shuffle
          const shuffled = [...rights].sort(() => Math.random() - 0.5);
          matchingOptionsMap[q.id] = shuffled;
        }
      });
      setShuffledMatchOptions(matchingOptionsMap);

      const newQuiz: Quiz = {
        id: `quiz-${Date.now()}`,
        title: rawQuiz.title || `${topic || subject || "Custom Study"} Comprehension Exam`,
        questions: enrichedQuestions,
        suggestedRevisionTopics: rawQuiz.suggestedRevisionTopics || [],
        completed: false,
      };

      setActiveQuiz(newQuiz);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to generate quiz. Please verify your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAnswer = (qId: string, value: string) => {
    if (submitted) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const handleMatchSelect = (qId: string, left: string, right: string) => {
    if (submitted) return;
    setSelectedMatches((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] || {}),
        [left]: right
      }
    }));
  };

  const handleSubmitQuiz = () => {
    if (!activeQuiz || submitted) return;

    let cCount = 0;
    let wCount = 0;

    const gradedQuestions = activeQuiz.questions.map((question) => {
      let isCorrect = false;
      let userAnswer = "";

      if (question.type === "multiple-choice" || question.type === "true-false") {
        userAnswer = selectedAnswers[question.id] || "";
        isCorrect = userAnswer.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase();
      } else if (question.type === "fill-blanks") {
        userAnswer = fillAnswers[question.id] || "";
        isCorrect = userAnswer.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase();
      } else if (question.type === "short-answer") {
        userAnswer = shortAnswers[question.id] || "";
        // Simple heuristic validation: if user wrote something meaningful, mark correct or let them evaluate
        isCorrect = userAnswer.trim().length >= 4;
      } else if (question.type === "long-answer") {
        userAnswer = longAnswers[question.id] || "";
        isCorrect = userAnswer.trim().length >= 10;
      } else if (question.type === "match-following") {
        // Evaluate matching pairs
        const studentPairs = selectedMatches[question.id] || {};
        const correctPairs = question.pairs || [];
        
        let matchScores = 0;
        correctPairs.forEach((pair) => {
          if (studentPairs[pair.left] === pair.right) {
            matchScores++;
          }
        });

        isCorrect = matchScores === correctPairs.length;
        userAnswer = Object.entries(studentPairs)
          .map(([l, r]) => `${l} ➔ ${r}`)
          .join(", ") || "No matches selected";
      }

      if (isCorrect) {
        cCount++;
      } else {
        wCount++;
      }

      return {
        ...question,
        userAnswer,
        isCorrect,
      };
    });

    const scorePercent = Math.round((cCount / activeQuiz.questions.length) * 100);
    
    setCorrectCount(cCount);
    setWrongCount(wCount);
    setCalculatedScore(scorePercent);
    setSubmitted(true);
    
    setActiveQuiz({
      ...activeQuiz,
      questions: gradedQuestions,
      completed: true,
      score: scorePercent,
      correctCount: cCount,
      wrongCount: wCount
    });

    onLogQuizScore(scorePercent);
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setShortAnswers({});
    setLongAnswers({});
    setFillAnswers({});
    setSelectedMatches({});
    setSubmitted(false);
    setCalculatedScore(null);
    setCorrectCount(0);
    setWrongCount(0);

    if (activeQuiz) {
      // Re-shuffle the matching questions options again
      const matchingOptionsMap: { [qId: string]: string[] } = {};
      activeQuiz.questions.forEach((q) => {
        if (q.type === "match-following" && q.pairs && q.pairs.length > 0) {
          const rights = q.pairs.map((p) => p.right);
          const shuffled = [...rights].sort(() => Math.random() - 0.5);
          matchingOptionsMap[q.id] = shuffled;
        }
      });
      setShuffledMatchOptions(matchingOptionsMap);

      setActiveQuiz({
        ...activeQuiz,
        questions: activeQuiz.questions.map(q => ({ ...q, userAnswer: undefined, isCorrect: undefined })),
        completed: false,
        score: undefined
      });
    }
  };

  const handleDownloadRevision = () => {
    if (!activeQuiz) return;

    let txt = `==================================================
STUDY BUDDY SMART QUIZ REVISION SHEET
Quiz Title: ${activeQuiz.title}
Difficulty: ${difficulty.toUpperCase()}
Score: ${calculatedScore}% (${correctCount}/${activeQuiz.questions.length} Correct)
Date Taken: ${new Date().toLocaleDateString()}
==================================================\n\n`;

    if (activeQuiz.suggestedRevisionTopics && activeQuiz.suggestedRevisionTopics.length > 0) {
      txt += `## RECOMMENDED REVISION TOPICS:\n`;
      activeQuiz.suggestedRevisionTopics.forEach((topic, idx) => {
        txt += ` - [ ] ${topic}\n`;
      });
      txt += `\n--------------------------------------------------\n\n`;
    }

    txt += `## EVALUATED QUESTIONS BREAKDOWN:\n\n`;
    activeQuiz.questions.forEach((q, idx) => {
      txt += `[QUESTION ${idx + 1}] (${q.type.toUpperCase()})\n`;
      txt += `Question: ${q.text}\n`;
      
      if (q.type === "match-following" && q.pairs) {
        txt += `Shuffled Terms to Match:\n`;
        q.pairs.forEach(p => {
          txt += `  - Left Term: ${p.left}\n`;
        });
      }

      txt += `Your Answer: ${q.userAnswer || "None/Unanswered"}\n`;
      txt += `Correct Solution Indicator: ${q.correctAnswer}\n`;
      txt += `Result: ${q.isCorrect ? "✅ CORRECT" : "❌ INCORRECT"}\n`;
      txt += `Pedagogical Explanation:\n${q.explanation}\n`;
      txt += `\n--------------------------------------------------\n\n`;
    });

    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeQuiz.title.toLowerCase().replace(/\s+/g, "_")}_revision.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 text-left" id="smart-quiz-generator-panel">
      
      {/* Quiz Settings Sidebar (4 cols) */}
      <div className="xl:col-span-4 space-y-6">
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-50">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
              <BookMarked className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block leading-none">
                QUIZ LAB
              </span>
              <h2 className="text-sm font-black text-slate-900 tracking-tight mt-1">
                Active Recall Quiz Lab
              </h2>
            </div>
          </div>

          {/* Source Tabs */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Choose quiz input source
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => { setActiveSourceTab("paste"); setError(null); }}
                className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                  activeSourceTab === "paste"
                    ? "bg-white text-indigo-600 shadow-xs font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                📝 Pasted Notes
              </button>
              <button
                type="button"
                onClick={() => { setActiveSourceTab("upload"); setError(null); }}
                className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                  activeSourceTab === "upload"
                    ? "bg-white text-indigo-600 shadow-xs font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                📂 PDF / Doc
              </button>
              <button
                type="button"
                onClick={() => { setActiveSourceTab("topic"); setError(null); }}
                className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                  activeSourceTab === "topic"
                    ? "bg-white text-indigo-600 shadow-xs font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                🎯 Topic
              </button>
              <button
                type="button"
                onClick={() => { setActiveSourceTab("subject"); setError(null); }}
                className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                  activeSourceTab === "subject"
                    ? "bg-white text-indigo-600 shadow-xs font-black"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                🏫 Subject
              </button>
            </div>
          </div>

          {/* Conditional Inputs based on Tab */}
          <div className="pt-1">
            {activeSourceTab === "paste" && (
              <div className="space-y-3 animate-fade-in">
                <div
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-xl p-3 text-center cursor-pointer transition-all ${
                    dragOver ? "border-indigo-500 bg-indigo-50/20" : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                  }`}
                >
                  <UploadCloud className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                  <p className="text-[10px] font-bold text-slate-700">Drag/Drop TXT or MD notes file here</p>
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Paste textbook outlines, lecture logs, study guides, or handwritten transcriptions here..."
                  className="w-full h-32 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500 outline-none resize-none font-semibold text-slate-800 leading-relaxed"
                />
              </div>
            )}

            {activeSourceTab === "upload" && (
              <div className="space-y-3 animate-fade-in">
                {!uploadedFile ? (
                  <div
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    onDrop={onDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                      dragOver ? "border-indigo-500 bg-indigo-50/30" : "border-slate-200 bg-slate-50/30 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={onFileChange}
                      accept=".pdf,.docx,.pptx,.ppt,.txt,.jpg,.jpeg,.png,.webp"
                      className="hidden"
                    />
                    <FileText className="w-7 h-7 text-indigo-500 mx-auto mb-2 animate-pulse" />
                    <p className="text-xs font-bold text-slate-800">Upload PDF, Doc, Slides or Image</p>
                    <p className="text-[9px] text-slate-400 mt-1 font-mono">Max 20MB. Fully scanned OCR processed.</p>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate leading-snug">{uploadedFile.name}</p>
                        <p className="text-[9px] text-slate-400 font-mono">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeUploadedFile}
                      className="p-1 text-slate-400 hover:text-red-500 hover:bg-slate-100 rounded-lg"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeSourceTab === "topic" && (
              <div className="space-y-1.5 animate-fade-in">
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
                  Enter Educational Topic
                </label>
                <div className="relative">
                  <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Mitochondria, Quantum Mechanics, Mitosis..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500 outline-none font-bold text-slate-800"
                  />
                </div>
                <p className="text-[9px] text-slate-400 pl-1">Study Buddy will synthesize custom questions on this topic using internal intelligence.</p>
              </div>
            )}

            {activeSourceTab === "subject" && (
              <div className="space-y-1.5 animate-fade-in">
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
                  Enter Subject Name
                </label>
                <div className="relative">
                  <BookOpen className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Organic Chemistry, Macroeconomics, US Civil War..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500 outline-none font-bold text-slate-800"
                  />
                </div>
                <p className="text-[9px] text-slate-400 pl-1">Study Buddy will compile comprehensive curriculum level questions for this subject.</p>
              </div>
            )}
          </div>

          {/* Difficulty Selection */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Select Difficulty Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["easy", "medium", "hard"] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficulty(diff)}
                  className={`py-2 px-1 rounded-xl text-[11px] font-bold cursor-pointer transition-all border capitalize ${
                    difficulty === diff
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-black shadow-xs"
                      : "bg-white border-slate-100 text-slate-500 hover:text-slate-700 hover:border-slate-200"
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Question Format Selection */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Question Format / Type
            </label>
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value as any)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs outline-none focus:border-indigo-500 font-bold text-slate-800"
            >
              <option value="mix">🔄 Mixed Formats (Random Mix)</option>
              <option value="multiple-choice">📝 Multiple Choice Questions (MCQ)</option>
              <option value="true-false">🔘 True or False</option>
              <option value="fill-blanks">✏️ Fill in the Blanks</option>
              <option value="short-answer">📝 Short Answers</option>
              <option value="long-answer">📖 Long Answers / Essays</option>
              <option value="match-following">🔗 Match the Following</option>
            </select>
          </div>

          {/* Question Count Selector */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 font-mono">
              Number of Questions
            </label>
            <div className="grid grid-cols-5 gap-1 bg-slate-100 p-1 rounded-xl">
              {[3, 5, 8, 10, 15].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all ${
                    questionCount === cnt
                      ? "bg-white text-indigo-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2 text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="text-[10px] font-bold leading-relaxed">{error}</span>
            </div>
          )}

          {/* Generate Button */}
          <button
            onClick={handleGenerateQuiz}
            disabled={loading}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-colors"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Synthesizing Custom Quiz...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300 fill-current" />
                Generate Smart Quiz
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Quiz Zone (8 cols) */}
      <div className="xl:col-span-8">
        <AnimatePresence mode="wait">
          
          {/* Skeleton Loader */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="bg-white border border-slate-100 rounded-3xl p-8 shadow-xs space-y-6 h-full min-h-[450px] flex flex-col justify-between"
            >
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b border-slate-50 pb-4">
                  <div className="space-y-2">
                    <div className="h-3 bg-slate-100 rounded-md w-32 animate-pulse" />
                    <div className="h-4.5 bg-slate-100 rounded-md w-56 animate-pulse" />
                  </div>
                  <div className="h-8 bg-slate-100 rounded-full w-24 animate-pulse" />
                </div>

                <div className="space-y-4">
                  {[1, 2, 3].map((val) => (
                    <div key={val} className="p-5 bg-slate-50/50 border border-slate-100/50 rounded-2xl space-y-3">
                      <div className="h-3 bg-slate-100 rounded-md w-16 animate-pulse" />
                      <div className="h-3.5 bg-slate-100 rounded-md w-[85%] animate-pulse" />
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <div className="h-8 bg-slate-100 rounded-xl w-full animate-pulse" />
                        <div className="h-8 bg-slate-100 rounded-xl w-full animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-center space-y-1">
                <span className="text-[10px] font-extrabold text-indigo-600 tracking-widest font-mono uppercase block animate-pulse">
                  STUDY BUDDY IS CONSULTING ACADEMIC SCHEMAS...
                </span>
                <p className="text-[9px] text-slate-400">Extracting materials, indexing formulas, constructing matching arrays, and drafting revision modules.</p>
              </div>
            </motion.div>
          )}

          {/* Initial State Placeholder */}
          {!loading && !activeQuiz && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-xs flex flex-col items-center justify-center h-full min-h-[480px] space-y-4"
            >
              <div className="p-4 bg-indigo-50 text-indigo-600 border border-indigo-100/30 rounded-full">
                <GraduationCap className="w-8 h-8 animate-bounce" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h2 className="text-base font-black text-slate-900 tracking-tight">Active Recall Revision Center</h2>
                <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                  Select your input source on the left—paste textbook chapters, upload PDFs/slides, or specify any topic/subject. 
                  We will build an interactive custom graded exam on-the-fly supporting multiple choice, true/false, match-the-following, and direct conceptual answers.
                </p>
              </div>
            </motion.div>
          )}

          {/* Active Quiz Grader Interface */}
          {!loading && activeQuiz && (
            <motion.div
              key={activeQuiz.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Scoreboard Celebrate banner displayed after quiz submission */}
              {submitted && (
                <div className="bg-gradient-to-br from-indigo-900 via-slate-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-md relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 text-white/5 translate-x-12 translate-y-12 font-black font-mono text-9xl pointer-events-none select-none">
                    PASS
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    
                    {/* Score Ring */}
                    <div className="md:col-span-4 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-white/10 pb-6 md:pb-0">
                      <div className="relative w-28 h-28 flex items-center justify-center rounded-full border-4 border-dashed border-indigo-400/30">
                        <div className="absolute inset-2 bg-indigo-500/10 rounded-full animate-ping" />
                        <div className="text-center z-10">
                          <span className="text-3xl font-black font-mono tracking-tight text-emerald-400">
                            {calculatedScore}%
                          </span>
                          <span className="block text-[9px] font-extrabold text-indigo-300 font-mono tracking-widest uppercase mt-0.5">
                            SCORE
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Stats details & Revise list */}
                    <div className="md:col-span-8 space-y-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-2xl flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          <div>
                            <span className="text-[9px] text-emerald-300 font-extrabold block uppercase tracking-wider font-mono">Correct Answers</span>
                            <span className="text-xs font-black font-mono text-emerald-400">{correctCount} Questions</span>
                          </div>
                        </div>

                        <div className="bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-2xl flex items-center gap-2">
                          <X className="w-4 h-4 text-rose-400 shrink-0" />
                          <div>
                            <span className="text-[9px] text-rose-300 font-extrabold block uppercase tracking-wider font-mono">Wrong Answers</span>
                            <span className="text-xs font-black font-mono text-rose-400">{wrongCount} Questions</span>
                          </div>
                        </div>
                      </div>

                      {/* Suggested Revision Topics section */}
                      {activeQuiz.suggestedRevisionTopics && activeQuiz.suggestedRevisionTopics.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          <span className="text-[9px] font-mono tracking-widest font-extrabold text-indigo-300 uppercase block pl-0.5">
                            Suggested Study Revision Topics
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeQuiz.suggestedRevisionTopics.map((topicStr, tIdx) => (
                              <div key={tIdx} className="flex items-center gap-2 bg-white/5 border border-white/10 p-2.5 rounded-xl text-left hover:bg-white/10 transition-all">
                                <ChevronRight className="w-3.5 h-3.5 text-indigo-400" />
                                <span className="text-[11px] font-bold text-slate-200 line-clamp-1">{topicStr}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              )}

              {/* Main Quiz Sheet */}
              <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-6">
                
                {/* Exam Title Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
                  <div>
                    <span className="text-[9px] font-extrabold text-indigo-600 bg-indigo-50 border border-indigo-150 px-3 py-1 rounded-full uppercase tracking-wider font-mono">
                      {difficulty} MODE • {activeQuiz.questions.length} QUESTIONS
                    </span>
                    <h3 className="text-base font-black text-slate-900 tracking-tight mt-2.5">
                      {activeQuiz.title}
                    </h3>
                  </div>

                  {submitted && (
                    <button
                      onClick={handleDownloadRevision}
                      className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 border border-indigo-100/50 text-indigo-600 rounded-xl text-xs font-black hover:bg-indigo-100/30 cursor-pointer transition-all self-start sm:self-auto shrink-0"
                    >
                      <FileDown className="w-4 h-4" />
                      Download Revision Sheet
                    </button>
                  )}
                </div>

                {/* Questions render checklist */}
                <div className="space-y-6">
                  {activeQuiz.questions.map((q, qIdx) => {
                    const isMC = q.type === "multiple-choice";
                    const isTF = q.type === "true-false";
                    const isFB = q.type === "fill-blanks";
                    const isSA = q.type === "short-answer";
                    const isLA = q.type === "long-answer";
                    const isMatch = q.type === "match-following";

                    const isCorrect = q.isCorrect;
                    const questionGraded = submitted;

                    return (
                      <div
                        key={q.id}
                        className={`p-5 rounded-2xl border transition-all ${
                          questionGraded
                            ? isCorrect
                              ? "bg-emerald-50/10 border-emerald-150"
                              : "bg-rose-50/10 border-rose-150"
                            : "bg-slate-50/30 border-slate-100/70 hover:border-slate-150"
                        }`}
                      >
                        {/* Question label & difficulty badge */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 bg-slate-200/80 text-slate-800 text-[9px] font-extrabold font-mono rounded-md">
                              Q{qIdx + 1}
                            </span>
                            <span className="text-[9px] text-slate-400 uppercase tracking-widest font-mono font-bold">
                              {q.type.replace("-", " ")}
                            </span>
                          </div>

                          {questionGraded && (
                            <div className="flex items-center gap-1 shrink-0">
                              {isCorrect ? (
                                <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-lg px-2 py-0.5 text-[9px] font-extrabold flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" /> Correct
                                </span>
                              ) : (
                                <span className="bg-rose-50 text-rose-700 border border-rose-100 rounded-lg px-2 py-0.5 text-[9px] font-extrabold flex items-center gap-1">
                                  <X className="w-3 h-3 text-rose-500" /> Wrong
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Question text */}
                        <p className="text-xs font-black text-slate-800 leading-relaxed mb-4">
                          {q.text}
                        </p>

                        {/* RENDER QUESTION INTERACTIVE CONTROLS */}
                        
                        {/* 1. Multiple Choice & 2. True / False */}
                        {(isMC || isTF) && q.options && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {q.options.map((opt, oIdx) => {
                              const isSelected = selectedAnswers[q.id] === opt;
                              const isCorrectOpt = opt.toLowerCase() === q.correctAnswer.toLowerCase();

                              let styleClass = "bg-white border-slate-150 text-slate-700 hover:bg-slate-50/50";
                              if (isSelected) {
                                styleClass = "bg-indigo-50/50 border-indigo-500 text-indigo-900 font-bold shadow-2xs";
                              }

                              if (questionGraded) {
                                if (isCorrectOpt) {
                                  styleClass = "bg-emerald-50/80 border-emerald-500 text-emerald-950 font-black";
                                } else if (isSelected) {
                                  styleClass = "bg-rose-50/80 border-rose-450 text-rose-950 line-through";
                                } else {
                                  styleClass = "bg-slate-50/30 border-slate-100 text-slate-400 cursor-not-allowed";
                                }
                              }

                              return (
                                <button
                                  key={oIdx}
                                  type="button"
                                  onClick={() => handleSelectAnswer(q.id, opt)}
                                  disabled={questionGraded}
                                  className={`p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between cursor-pointer ${styleClass}`}
                                >
                                  <span>{opt}</span>
                                  {questionGraded && isCorrectOpt && (
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-2" />
                                  )}
                                  {questionGraded && isSelected && !isCorrectOpt && (
                                    <X className="w-3.5 h-3.5 text-rose-500 shrink-0 ml-2" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 3. Fill in the Blanks */}
                        {isFB && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              disabled={questionGraded}
                              placeholder="Type the word(s) that fit the blank..."
                              value={fillAnswers[q.id] || ""}
                              onChange={(e) => {
                                if (!submitted) {
                                  setFillAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                                }
                              }}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 outline-none font-bold text-slate-800 placeholder-slate-400"
                            />
                            {questionGraded && (
                              <div className="bg-emerald-50 text-emerald-900 p-3 rounded-xl text-[11px] font-bold border border-emerald-100 flex items-center justify-between">
                                <span>Correct Blank Answer: <strong className="font-mono text-emerald-600 underline decoration-emerald-500 decoration-2">{q.correctAnswer}</strong></span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 4. Short Answers */}
                        {isSA && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              disabled={questionGraded}
                              placeholder="Type your brief response..."
                              value={shortAnswers[q.id] || ""}
                              onChange={(e) => {
                                if (!submitted) {
                                  setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                                }
                              }}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 outline-none font-bold text-slate-800"
                            />
                            {questionGraded && (
                              <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl text-[11px] text-slate-600 space-y-1">
                                <span className="font-bold text-slate-800 block">Ideal Model Key Concept:</span>
                                <p className="font-semibold">{q.correctAnswer}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 5. Long Answers */}
                        {isLA && (
                          <div className="space-y-2">
                            <textarea
                              rows={4}
                              disabled={questionGraded}
                              placeholder="Write your detailed conceptual answer or explanation..."
                              value={longAnswers[q.id] || ""}
                              onChange={(e) => {
                                if (!submitted) {
                                  setLongAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                                }
                              }}
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 outline-none font-bold text-slate-800 resize-none leading-relaxed"
                            />
                            {questionGraded && (
                              <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl text-[11px] text-slate-600 space-y-1.5">
                                <span className="font-bold text-slate-800 block">Grading Guide & Model Response:</span>
                                <p className="whitespace-pre-line font-semibold leading-relaxed">{q.correctAnswer}</p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 6. Match the Following */}
                        {isMatch && q.pairs && (
                          <div className="space-y-3.5 pt-2">
                            <span className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-widest font-mono pl-0.5">
                              Match terms to correct descriptions
                            </span>
                            
                            <div className="space-y-2.5">
                              {q.pairs.map((pair, pIdx) => {
                                const userSelectedVal = selectedMatches[q.id]?.[pair.left] || "";
                                const isPairCorrect = userSelectedVal === pair.right;

                                return (
                                  <div key={pIdx} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                                    {/* Left term */}
                                    <div className="md:col-span-5 p-2.5 bg-slate-100 border border-slate-150/50 rounded-xl text-xs font-bold text-slate-800 truncate">
                                      {pair.left}
                                    </div>
                                    
                                    {/* Link arrow */}
                                    <div className="hidden md:flex md:col-span-1 justify-center">
                                      <ChevronRight className="w-4 h-4 text-slate-400" />
                                    </div>

                                    {/* Right drop down select */}
                                    <div className="md:col-span-6 relative">
                                      <select
                                        disabled={questionGraded}
                                        value={userSelectedVal}
                                        onChange={(e) => handleMatchSelect(q.id, pair.left, e.target.value)}
                                        className={`w-full px-3 py-2.5 bg-white border rounded-xl text-xs font-semibold outline-none focus:border-indigo-500 transition-all ${
                                          questionGraded
                                            ? isPairCorrect
                                              ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-bold"
                                              : "border-rose-400 bg-rose-50 text-rose-950 font-bold"
                                            : "border-slate-200"
                                        }`}
                                      >
                                        <option value="">-- Choose matching definition --</option>
                                        {(shuffledMatchOptions[q.id] || []).map((optVal, oIdx) => (
                                          <option key={oIdx} value={optVal}>
                                            {optVal}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {questionGraded && (
                              <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl text-[11px] text-slate-600 space-y-1">
                                <span className="font-bold text-slate-800 block">Correct Term Matches:</span>
                                <div className="space-y-1">
                                  {q.pairs.map((p, pI) => (
                                    <p key={pI} className="font-semibold text-slate-700">
                                      • <strong className="text-slate-900">{p.left}</strong> ➔ {p.right}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* EXPLANATIONS CONTAINER DISPLAYED AFTER SUBMIT */}
                        {questionGraded && q.explanation && (
                          <div className="mt-4 p-4 bg-white/50 border border-dashed border-slate-150 rounded-xl text-[11px] text-slate-500 leading-relaxed flex gap-2">
                            <HelpCircle className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-black text-slate-700 block mb-0.5">Academic Explanation:</span>
                              {q.explanation}
                            </div>
                          </div>
                        )}

                      </div>
                    );
                  })}
                </div>

                {/* Submit / retake actions footer */}
                <div className="pt-4 border-t border-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-slate-400">
                  {submitted ? (
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="py-2.5 px-5 bg-white border border-slate-200 hover:bg-slate-50 text-xs font-black text-slate-800 rounded-full flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-4 h-4 text-slate-500" />
                      Retake Exam
                    </button>
                  ) : (
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-[10px] text-slate-400 font-bold leading-normal">
                          Answer as best as you can. Submitting logs performance scores automatically.
                        </span>
                      </div>
                      
                      <button
                        type="button"
                        onClick={handleSubmitQuiz}
                        className="py-2.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-xs font-black text-white rounded-full flex items-center gap-2 cursor-pointer transition-all shadow-xs"
                      >
                        <GraduationCap className="w-4 h-4 text-indigo-200 fill-current" />
                        Grade My Quiz
                      </button>
                    </div>
                  )}
                </div>

              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

    </div>
  );
}

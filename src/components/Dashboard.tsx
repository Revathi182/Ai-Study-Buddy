import React, { useState, useEffect } from "react";
import { UserProfile, authService } from "../lib/authService";
import { StudyPlan, StudySessionLog, StudyTask } from "../types";
import { 
  Sparkles, 
  Flame, 
  Trophy, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  BookOpen, 
  GraduationCap, 
  Calendar, 
  Plus, 
  Trash2, 
  Zap, 
  ChevronRight, 
  BookMarked,
  ArrowRight,
  User,
  Quote
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import PomodoroTimer from "./PomodoroTimer";

interface Exam {
  id: string;
  subject: string;
  title: string;
  date: string;
}

interface DashboardProps {
  user: UserProfile;
  plans: StudyPlan[];
  logs: StudySessionLog[];
  activePlanId: string | null;
  onToggleTask: (planId: string, milestoneId: string, taskId: string) => void;
  onLogStudyTime: (minutes: number) => void;
  onNavigateTab: (tab: "plan" | "explain" | "quiz" | "progress" | "profile") => void;
}

export default function Dashboard({
  user,
  plans,
  logs,
  activePlanId,
  onToggleTask,
  onLogStudyTime,
  onNavigateTab
}: DashboardProps) {
  // Local state for exams
  const [exams, setExams] = useState<Exam[]>([]);
  const [showAddExam, setShowAddExam] = useState(false);
  const [newExamSubject, setNewExamSubject] = useState("");
  const [newExamTitle, setNewExamTitle] = useState("");
  const [newExamDate, setNewExamDate] = useState("");

  // AI recommendations and quote state
  const [aiRecs, setAiRecs] = useState<string[]>([]);
  const [aiQuote, setAiQuote] = useState("");
  const [aiQuoteAuthor, setAiQuoteAuthor] = useState("");
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Manual study logging state
  const [showLogModal, setShowLogModal] = useState(false);
  const [manualMinutes, setManualMinutes] = useState(30);
  const [justLoggedSuccess, setJustLoggedSuccess] = useState(false);

  // 1. Get current time of day for welcome message
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  // 2. Fetch study time logged today
  const getTodayDateString = () => {
    return new Date().toISOString().split("T")[0];
  };

  const todayLog = logs.find((l) => l.date === getTodayDateString());
  const minutesToday = todayLog ? todayLog.minutesStudied : 0;
  const hoursTodayDecimal = (minutesToday / 60).toFixed(1);

  // 3. Daily study goal percentage calculations
  const goalPercentage = Math.min(Math.round((minutesToday / user.dailyGoalMinutes) * 100), 100);

  // 4. Completed topics/tasks calculation
  const totalTasksCompleted = logs.reduce((sum, curr) => sum + curr.tasksCompleted, 0);

  // 5. Load/Save exams under user context
  useEffect(() => {
    if (!user) return;
    try {
      const stored = localStorage.getItem(`study_buddy_exams_${user.uid}`);
      if (stored) {
        setExams(JSON.parse(stored));
      } else {
        // Pre-populate some exams for demo
        const demoExams: Exam[] = [
          { id: "e1", subject: user.subjects[0] || "Computer Science", title: "Midterm Exam", date: new Date(Date.now() + 86400000 * 5).toISOString().split("T")[0] },
          { id: "e2", subject: user.subjects[1] || "Mathematics", title: "Final Board Evaluation", date: new Date(Date.now() + 86400000 * 14).toISOString().split("T")[0] }
        ];
        setExams(demoExams);
        localStorage.setItem(`study_buddy_exams_${user.uid}`, JSON.stringify(demoExams));
      }
    } catch (e) {
      console.error("Failed to load exams", e);
    }
  }, [user]);

  const saveExams = (updated: Exam[]) => {
    setExams(updated);
    localStorage.setItem(`study_buddy_exams_${user.uid}`, JSON.stringify(updated));
  };

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamSubject.trim() || !newExamTitle.trim() || !newExamDate) return;

    const added: Exam = {
      id: `exam-${Date.now()}`,
      subject: newExamSubject.trim(),
      title: newExamTitle.trim(),
      date: newExamDate
    };

    const updated = [...exams, added].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    saveExams(updated);
    
    // Reset form
    setNewExamSubject("");
    setNewExamTitle("");
    setNewExamDate("");
    setShowAddExam(false);
  };

  const handleDeleteExam = (id: string) => {
    const updated = exams.filter((e) => e.id !== id);
    saveExams(updated);
  };

  // 6. Fetch AI recommendations & quote from proxy backend
  const fetchDashboardInsights = async () => {
    setLoadingInsights(true);
    try {
      const res = await fetch("/api/dashboard-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjects: user.subjects,
          streak: user.streak,
          hoursToday: Number(hoursTodayDecimal)
        })
      });
      if (res.ok) {
        const data = await res.json();
        setAiRecs(data.recommendations || []);
        setAiQuote(data.quote || "");
        setAiQuoteAuthor(data.quoteAuthor || "");
      } else {
        throw new Error("Proxy error response");
      }
    } catch (err) {
      console.error("Failed to fetch custom insights, falling back:", err);
      // Hardcoded high quality fallback
      setAiRecs([
        `Explain your key terms in "${user.subjects[0] || "your major"}" to a 5-year old in the Concept Explainer to unlock cognitive retention.`,
        "Try to maintain your focus momentum: Dedicate just 15 minutes of quiet time to clear a milestone task.",
        "Launch an interactive mock test with 5 quiz questions to test active recall before the day ends."
      ]);
      setAiQuote("The capacity to learn is a gift; the ability to learn is a skill; the willingness to learn is a choice.");
      setAiQuoteAuthor("Brian Herbert");
    } finally {
      setLoadingInsights(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboardInsights();
    }
  }, [user.subjects, user.streak]);

  // 7. Extract current day's study plans tasks
  const activePlan = plans.find((p) => p.id === activePlanId) || plans[0];
  
  // Get all incomplete tasks in current milestones scheduled for today, overdue, or general
  const pendingTasks: Array<{ task: StudyTask; milestoneId: string; planId: string }> = [];
  if (activePlan) {
    const todayStr = getTodayDateString();
    activePlan.milestones.forEach((m) => {
      m.tasks.forEach((t) => {
        if (!t.completed) {
          if (!t.scheduledDate || t.scheduledDate <= todayStr) {
            pendingTasks.push({ task: t, milestoneId: m.id, planId: activePlan.id });
          }
        }
      });
    });
  }

  // 8. Weekly stats dataset prep
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split("T")[0];
    const log = logs.find((l) => l.date === dateStr);
    return {
      dayName: weekdayNames[d.getDay()],
      minutes: log ? log.minutesStudied : 0,
      isToday: dateStr === getTodayDateString()
    };
  });

  const handleManualStudyLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualMinutes <= 0) return;
    onLogStudyTime(manualMinutes);
    setJustLoggedSuccess(true);
    setTimeout(() => {
      setJustLoggedSuccess(false);
      setShowLogModal(false);
    }, 1500);
  };

  return (
    <div className="space-y-8 animate-fade-in" id="dashboard-wrapper">
      
      {/* 1. Header Hero Welcome */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 text-white p-8 md:p-10 shadow-md">
        {/* Background visual graphics */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="absolute left-1/4 top-1/2 w-48 h-48 bg-indigo-600/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 text-left">
            <span className="text-[10px] uppercase tracking-widest font-extrabold text-indigo-400 font-mono block">
              ACADEMIC COMMAND CENTER
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              {getGreeting()}, {user.displayName}! 👋
            </h1>
            <p className="text-slate-350 text-xs md:text-sm max-w-xl leading-relaxed">
              Welcome back to your cognitive workspace. Today is a great opportunity to expand your knowledge of <strong>{user.subjects.join(", ")}</strong>. Keep up the high standards!
            </p>
          </div>

          {/* Quick stats panel */}
          <div className="flex gap-4 self-start md:self-auto">
            <div className="bg-slate-800/80 border border-slate-700/50 p-3.5 px-4.5 rounded-2xl text-center shadow-sm">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">LEVEL</span>
              <span className="text-lg font-black text-indigo-400 font-mono">{user.level}</span>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/50 p-3.5 px-4.5 rounded-2xl text-center shadow-sm flex items-center gap-1.5">
              <div className="text-center">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">STREAK</span>
                <span className="text-lg font-black text-amber-500 font-mono flex items-center justify-center gap-1">
                  <Flame className="w-5 h-5 text-orange-500 animate-pulse inline" />
                  {user.streak}d
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Core Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Main Daily Stats, Goal Wheel, and Today's Study Plan (8/12 width) */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Quick Stats Bento cards & Goal Ring */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            
            {/* 1. Daily Study Goal Circle */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col items-center justify-center text-center">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono mb-4 block">
                DAILY GOAL PROGRESS
              </span>
              
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* SVG Radial Progress */}
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    className="stroke-slate-100 fill-none"
                    strokeWidth="8"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    className="stroke-indigo-600 fill-none transition-all duration-500"
                    strokeWidth="8"
                    strokeDasharray={`${2 * Math.PI * 40}`}
                    strokeDashoffset={`${2 * Math.PI * 40 * (1 - goalPercentage / 100)}`}
                    strokeLinecap="round"
                  />
                </svg>
                
                {/* Text centered */}
                <div className="absolute flex flex-col items-center">
                  <span className="text-base font-black text-slate-900 font-mono leading-none">{goalPercentage}%</span>
                  <span className="text-[9px] text-slate-400 font-semibold uppercase mt-0.5">completed</span>
                </div>
              </div>

              <div className="mt-4">
                <span className="text-xs font-bold text-slate-800 block">
                  {minutesToday} of {user.dailyGoalMinutes} mins
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {Math.max(0, user.dailyGoalMinutes - minutesToday)} mins to target
                </span>
              </div>
            </div>

            {/* 2. Study Streak Card */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col justify-between text-left relative overflow-hidden">
              <div className="absolute -right-4 -bottom-4 opacity-5 pointer-events-none">
                <Flame className="w-24 h-24 text-orange-500" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">STUDY STREAK</span>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black text-slate-900 font-mono">{user.streak}</span>
                  <span className="text-xs font-bold text-slate-500">Days Active</span>
                </div>
              </div>
              
              <div className="mt-4 p-3 bg-amber-50 rounded-2xl border border-amber-100/50">
                <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block font-mono">STREAK HEALTH</span>
                <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                  Keep learning daily. Streak resets in <strong>14 hours</strong>!
                </p>
              </div>
            </div>

            {/* 3. Hours Studied & Topics completed today */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col justify-between text-left relative overflow-hidden">
              <div className="absolute -right-4 -bottom-4 opacity-5 pointer-events-none">
                <CheckCircle2 className="w-24 h-24 text-indigo-500" />
              </div>
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">HOURS STUDIED</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900 font-mono">{hoursTodayDecimal}</span>
                    <span className="text-xs font-bold text-slate-400">hours</span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest font-mono block">TOTAL COMPLETED TASKS</span>
                  <span className="text-sm font-extrabold text-indigo-600 font-mono block mt-0.5">
                    {totalTasksCompleted} Study Tasks
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Today's Study Plan Tasks Component */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-4">
              <div className="space-y-0.5 text-left">
                <h2 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <BookMarked className="w-4.5 h-4.5 text-indigo-600" />
                  Today's Study Plan Tasks
                </h2>
                <p className="text-[11px] text-slate-400">
                  Active Plan: <span className="font-semibold text-indigo-600">{activePlan ? activePlan.title : "None Active"}</span>
                </p>
              </div>
              <button 
                onClick={() => onNavigateTab("plan")}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
              >
                Go to Plans
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingTasks.length === 0 ? (
              <div className="py-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200/50">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2.5 animate-bounce" />
                <p className="text-xs font-bold text-slate-800">All tasks completed or no plan active!</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
                  Take a moment to generate a new custom study syllabus, explain concepts, or mock test your knowledge.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingTasks.slice(0, 4).map(({ task, milestoneId, planId }) => (
                  <div 
                    key={task.id}
                    className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-100 rounded-2xl transition-all hover:bg-slate-100/40"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onChange={() => onToggleTask(planId, milestoneId, task.id)}
                        className="w-4 h-4 text-indigo-600 border-slate-200 rounded-sm focus:ring-indigo-500 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-700">{task.title}</span>
                    </div>
                    
                    <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100/50 px-2.5 py-0.5 rounded-full font-mono uppercase">
                      Study Task
                    </span>
                  </div>
                ))}
                
                {pendingTasks.length > 4 && (
                  <p className="text-center text-[11px] text-slate-400 font-semibold pt-2">
                    + {pendingTasks.length - 4} more study task(s) active in your current milestones
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Weekly progress study minutes metrics */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono mb-4 block text-left">
              WEEKLY PROGRESS METRICS (MINUTES STUDIED)
            </span>
            
            <div className="flex items-end justify-between h-32 pt-4 px-2">
              {last7Days.map((item, index) => {
                // Find max study minutes to scale bars
                const maxMins = Math.max(...last7Days.map(d => d.minutes), 60);
                const heightPercentage = (item.minutes / maxMins) * 100;
                
                return (
                  <div key={index} className="flex flex-col items-center flex-1 gap-2.5">
                    {/* Bar representation */}
                    <div className="w-full max-w-[28px] bg-slate-100 rounded-t-lg h-24 flex items-end relative group">
                      <div 
                        className={`w-full rounded-t-lg transition-all duration-500 relative ${
                          item.isToday 
                            ? "bg-indigo-600 group-hover:bg-indigo-700" 
                            : "bg-slate-350 group-hover:bg-slate-400"
                        }`}
                        style={{ height: `${Math.max(heightPercentage, 4)}%` }}
                      >
                        {/* Tooltip on hover */}
                        <span className="absolute -top-7 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white text-[9px] font-bold px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20 font-mono">
                          {item.minutes} mins
                        </span>
                      </div>
                    </div>
                    {/* Day label */}
                    <span className={`text-[10px] font-mono font-bold ${item.isToday ? "text-indigo-600 font-black" : "text-slate-400"}`}>
                      {item.dayName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Upcoming Exams, AI Recommendations & Motivational Quote (4/12 width) */}
        <div className="lg:col-span-4 space-y-8">
          
          {/* Pomodoro Timer widget */}
          <PomodoroTimer 
            onLogStudyTime={onLogStudyTime}
            dailyGoalMinutes={user.dailyGoalMinutes}
            minutesToday={minutesToday}
          />

          {/* Quick Action Hub */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block text-left">
              STUDY COMMANDS HUB
            </span>
            
            <div className="grid grid-cols-2 gap-3.5">
              <button
                onClick={() => onNavigateTab("quiz")}
                className="p-3.5 bg-slate-50 border border-slate-100 hover:border-indigo-100 hover:bg-white rounded-2xl text-left cursor-pointer transition-all flex flex-col gap-2 group shadow-2xs"
              >
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl w-fit group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Take Quiz</span>
                  <span className="text-[10px] text-slate-400 block leading-snug">Test active recall</span>
                </div>
              </button>

              <button
                onClick={() => onNavigateTab("explain")}
                className="p-3.5 bg-slate-50 border border-slate-100 hover:border-indigo-100 hover:bg-white rounded-2xl text-left cursor-pointer transition-all flex flex-col gap-2 group shadow-2xs"
              >
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl w-fit group-hover:scale-105 transition-transform">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Explain</span>
                  <span className="text-[10px] text-slate-400 block leading-snug">Deconstruct concepts</span>
                </div>
              </button>

              <button
                onClick={() => onNavigateTab("plan")}
                className="p-3.5 bg-slate-50 border border-slate-100 hover:border-indigo-100 hover:bg-white rounded-2xl text-left cursor-pointer transition-all flex flex-col gap-2 group shadow-2xs"
              >
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl w-fit group-hover:scale-105 transition-transform">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">New Plan</span>
                  <span className="text-[10px] text-slate-400 block leading-snug">Deploy target schedule</span>
                </div>
              </button>

              <button
                onClick={() => setShowLogModal(true)}
                className="p-3.5 bg-indigo-600 text-white rounded-2xl text-left cursor-pointer transition-all hover:bg-indigo-700 flex flex-col gap-2 group shadow-sm"
              >
                <div className="p-2 bg-white/10 text-white rounded-xl w-fit group-hover:scale-105 transition-transform">
                  <Clock className="w-4 h-4 animate-pulse" />
                </div>
                <div>
                  <span className="text-xs font-bold block">Log Study</span>
                  <span className="text-[10px] text-indigo-200 block leading-snug">Track custom reading</span>
                </div>
              </button>
            </div>
          </div>

          {/* Upcoming Exams Component */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block text-left">
                UPCOMING EXAMS & DEADLINES
              </span>
              <button
                onClick={() => setShowAddExam(!showAddExam)}
                className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg cursor-pointer transition-colors"
                title="Schedule New Exam"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Collapsible Add Exam Form */}
            <AnimatePresence>
              {showAddExam && (
                <motion.form 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddExam}
                  className="space-y-3 p-3.5 bg-slate-50 border border-slate-100 rounded-2xl overflow-hidden"
                >
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Subject</label>
                    <select
                      value={newExamSubject}
                      onChange={(e) => setNewExamSubject(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    >
                      <option value="">Select Subject</option>
                      {user.subjects.map((sub, idx) => (
                        <option key={idx} value={sub}>{sub}</option>
                      ))}
                      <option value="General Study">General Study</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Exam Name</label>
                    <input
                      type="text"
                      placeholder="e.g., Final Algorithms Board"
                      value={newExamTitle}
                      onChange={(e) => setNewExamTitle(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Exam Date</label>
                    <input
                      type="date"
                      value={newExamDate}
                      onChange={(e) => setNewExamDate(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-150 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] rounded-lg cursor-pointer transition-colors"
                  >
                    Deploy Exam Countdown
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Exams List */}
            <div className="space-y-3">
              {exams.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No exams scheduled. Add one above!</p>
              ) : (
                exams.map((exam) => {
                  const daysLeft = Math.ceil(
                    (new Date(exam.date).getTime() - new Date().setHours(0, 0, 0, 0)) / (86400000)
                  );
                  
                  return (
                    <div 
                      key={exam.id}
                      className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl flex items-start justify-between relative group"
                    >
                      <div className="space-y-1 text-left">
                        <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100/50 px-2 py-0.5 rounded-full font-mono">
                          {exam.subject}
                        </span>
                        <h4 className="text-xs font-black text-slate-800 leading-snug">{exam.title}</h4>
                        <span className="text-[10px] text-slate-400 font-medium font-mono flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {exam.date}
                        </span>
                      </div>

                      <div className="text-right flex flex-col items-end gap-1 shrink-0">
                        <button
                          onClick={() => handleDeleteExam(exam.id)}
                          className="text-slate-350 hover:text-rose-500 cursor-pointer p-0.5"
                          title="Delete countdown"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-mono uppercase ${
                          daysLeft <= 2 
                            ? "bg-rose-50 border border-rose-100 text-rose-600 animate-pulse" 
                            : daysLeft <= 7 
                            ? "bg-amber-50 border border-amber-100 text-amber-600"
                            : "bg-slate-100 border border-slate-150 text-slate-600"
                        }`}>
                          {daysLeft === 0 ? "Today!" : daysLeft < 0 ? "Past" : `In ${daysLeft} days`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* AI Recommendations */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block text-left">
                DYNAMIC AI RECOMMENDATIONS
              </span>
              <button 
                onClick={fetchDashboardInsights} 
                disabled={loadingInsights}
                className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:text-slate-400 flex items-center gap-1"
              >
                <Sparkles className={`w-3.5 h-3.5 ${loadingInsights ? 'animate-spin' : ''}`} />
                {loadingInsights ? "Analyzing..." : "Refresh"}
              </button>
            </div>

            {loadingInsights ? (
              <div className="space-y-3 py-4">
                <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-2xl animate-pulse" />
              </div>
            ) : (
              <div className="space-y-3">
                {aiRecs.map((rec, rIdx) => (
                  <div 
                    key={rIdx} 
                    className="p-3 bg-indigo-50/30 border border-indigo-100/30 rounded-2xl text-left flex gap-2.5 items-start"
                  >
                    <div className="p-1 bg-indigo-100 text-indigo-600 rounded-lg shrink-0 mt-0.5">
                      <Zap className="w-3 h-3" />
                    </div>
                    <p className="text-[11px] text-slate-700 font-medium leading-relaxed">
                      {rec}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Motivational Quote Card */}
          {aiQuote && (
            <div className="bg-gradient-to-br from-indigo-50/50 to-indigo-100/10 border border-indigo-100/50 rounded-3xl p-6 shadow-xs relative overflow-hidden text-left">
              <div className="absolute right-3 top-3 opacity-10">
                <Quote className="w-12 h-12 text-indigo-600" />
              </div>
              <div className="space-y-3">
                <span className="text-[9px] text-indigo-600 font-extrabold uppercase tracking-widest font-mono block">
                  MOTIVATIONAL INSIGHT
                </span>
                <p className="text-xs font-semibold text-indigo-950 italic leading-relaxed">
                  "{aiQuote}"
                </p>
                <span className="text-[10px] font-bold text-indigo-600 font-mono block">
                  — {aiQuoteAuthor}
                </span>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* Manual Study Log Modal overlay */}
      <AnimatePresence>
        {showLogModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLogModal(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" 
            />
            
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl p-8 border border-slate-100 max-w-sm w-full relative z-10 shadow-lg text-left space-y-6"
            >
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  Log Manual Study Session
                </h3>
                <p className="text-xs text-slate-400 leading-normal">
                  Completed an offline reading session or drafted physical study notes? Log your minutes here to secure XP rewards.
                </p>
              </div>

              {justLoggedSuccess ? (
                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-center space-y-1">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto animate-bounce" />
                  <span className="text-xs font-black text-emerald-800 block">Session Tracked Successfully!</span>
                  <p className="text-[10px] text-emerald-600 font-medium">Synced progress logs with Firebase Cloud.</p>
                </div>
              ) : (
                <form onSubmit={handleManualStudyLog} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                      Minutes Studied
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[15, 30, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setManualMinutes(mins)}
                          className={`py-1.5 text-xs font-bold rounded-xl border cursor-pointer transition-all ${
                            manualMinutes === mins 
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-xs" 
                              : "bg-slate-50 border-slate-150 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>

                    <div className="pt-2">
                      <input
                        type="number"
                        min="5"
                        max="480"
                        value={manualMinutes}
                        onChange={(e) => setManualMinutes(Number(e.target.value))}
                        className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500 text-center font-mono font-bold"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowLogModal(false)}
                      className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-full cursor-pointer transition-colors text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs transition-colors text-center"
                    >
                      Confirm Log
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

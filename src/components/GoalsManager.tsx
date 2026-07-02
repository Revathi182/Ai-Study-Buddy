import React, { useState, useEffect } from "react";
import { UserProfile } from "../lib/authService";
import { StudyPlan, StudySessionLog, StudentGoal, Exam, GoalType, GoalMetric } from "../types";
import { 
  Sparkles, 
  Target, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  GraduationCap, 
  TrendingUp, 
  ChevronRight, 
  RefreshCw, 
  AlertCircle,
  HelpCircle,
  Sparkle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface GoalsManagerProps {
  user: UserProfile;
  plans: StudyPlan[];
  logs: StudySessionLog[];
  onLogStudyTime: (minutes: number) => void;
}

interface AIInsightData {
  goalStatusAnalysis: string;
  recommendedAdjustments: string[];
  suggestedRevisionSchedule: Array<{
    day: string;
    topic: string;
    activity: string;
    durationMinutes: number;
  }>;
  dailyPrepTarget: {
    studyMinutes: number;
    tasksCount: number;
    focusAreas: string[];
    rationale: string;
  };
}

export default function GoalsManager({
  user,
  plans,
  logs,
  onLogStudyTime
}: GoalsManagerProps) {
  // Goals local state
  const [goals, setGoals] = useState<StudentGoal[]>([]);
  const [activeGoalTab, setActiveGoalTab] = useState<GoalType>("daily");
  const [showAddGoal, setShowAddGoal] = useState(false);

  // Form states for Goal creation
  const [goalTitle, setGoalTitle] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("daily");
  const [goalMetric, setGoalMetric] = useState<GoalMetric>("minutes");
  const [goalTargetValue, setGoalTargetValue] = useState(30);
  const [goalDueDate, setGoalDueDate] = useState("");

  // Exams states
  const [exams, setExams] = useState<Exam[]>([]);
  const [showAddExam, setShowAddExam] = useState(false);
  const [examSubject, setExamSubject] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState("");

  // AI states
  const [aiInsights, setAiInsights] = useState<AIInsightData | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // 1. Load initial goals and exams from LocalStorage
  useEffect(() => {
    if (!user) return;
    try {
      // Load Goals
      const storedGoals = localStorage.getItem(`study_buddy_goals_${user.uid}`);
      if (storedGoals) {
        setGoals(JSON.parse(storedGoals));
      } else {
        // Prepopulate with elegant template goals
        const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split("T")[0];
        const nextWeekStr = new Date(Date.now() + 86400000 * 7).toISOString().split("T")[0];
        const nextMonthStr = new Date(Date.now() + 86400000 * 30).toISOString().split("T")[0];
        
        const initialGoals: StudentGoal[] = [
          {
            id: "g1",
            type: "daily",
            title: `Complete daily study quota for ${user.subjects[0] || "Academics"}`,
            metric: "minutes",
            targetValue: user.dailyGoalMinutes,
            currentValue: 0,
            completed: false,
            dueDate: tomorrowStr,
            createdAt: new Date().toISOString()
          },
          {
            id: "g2",
            type: "weekly",
            title: "Achieve stellar scores on generated quizzes",
            metric: "quizzes",
            targetValue: 3,
            currentValue: 0,
            completed: false,
            dueDate: nextWeekStr,
            createdAt: new Date().toISOString()
          },
          {
            id: "g3",
            type: "monthly",
            title: "Complete core syllabus milestones",
            metric: "tasks",
            targetValue: 10,
            currentValue: 0,
            completed: false,
            dueDate: nextMonthStr,
            createdAt: new Date().toISOString()
          }
        ];
        setGoals(initialGoals);
        localStorage.setItem(`study_buddy_goals_${user.uid}`, JSON.stringify(initialGoals));
      }

      // Load Exams
      const storedExams = localStorage.getItem(`study_buddy_exams_${user.uid}`);
      if (storedExams) {
        setExams(JSON.parse(storedExams));
      } else {
        const initialExams: Exam[] = [
          {
            id: "e1",
            subject: user.subjects[0] || "Computer Science",
            title: "Midterm Evaluation",
            date: new Date(Date.now() + 86400000 * 5).toISOString().split("T")[0]
          },
          {
            id: "e2",
            subject: user.subjects[1] || "Mathematics",
            title: "Final Board Exam",
            date: new Date(Date.now() + 86400000 * 14).toISOString().split("T")[0]
          }
        ];
        setExams(initialExams);
        localStorage.setItem(`study_buddy_exams_${user.uid}`, JSON.stringify(initialExams));
      }

      // Load cached AI insights
      const cachedAI = localStorage.getItem(`study_buddy_ai_goals_${user.uid}`);
      if (cachedAI) {
        setAiInsights(JSON.parse(cachedAI));
      }
    } catch (e) {
      console.error("Failed to load initial goals/exams data", e);
    }
  }, [user]);

  // Save utility
  const saveGoals = (updated: StudentGoal[]) => {
    setGoals(updated);
    localStorage.setItem(`study_buddy_goals_${user.uid}`, JSON.stringify(updated));
  };

  const saveExams = (updated: Exam[]) => {
    setExams(updated);
    localStorage.setItem(`study_buddy_exams_${user.uid}`, JSON.stringify(updated));
  };

  // Helper date parsing strings
  const getTodayDateString = () => new Date().toISOString().split("T")[0];

  // 2. Metrics Calculation engine (linked to real Study Logs)
  const calculateMetricProgress = (metric: GoalMetric, timeframe: GoalType): number => {
    const today = new Date();
    const todayStr = getTodayDateString();
    
    // Filter logs based on timeframe
    let filteredLogs = logs;
    if (timeframe === "daily") {
      filteredLogs = logs.filter(l => l.date === todayStr);
    } else if (timeframe === "weekly") {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      filteredLogs = logs.filter(l => new Date(l.date) >= sevenDaysAgo);
    } else if (timeframe === "monthly") {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      filteredLogs = logs.filter(l => new Date(l.date) >= thirtyDaysAgo);
    }

    if (metric === "minutes") {
      return filteredLogs.reduce((sum, log) => sum + log.minutesStudied, 0);
    }
    if (metric === "quizzes") {
      return filteredLogs.reduce((sum, log) => sum + log.quizzesTaken, 0);
    }
    if (metric === "tasks") {
      // Tasks completed can either come from logs or plans directly
      return filteredLogs.reduce((sum, log) => sum + log.tasksCompleted, 0);
    }
    return 0;
  };

  // 3. Dynamic sync of goals based on live logs
  useEffect(() => {
    if (goals.length === 0) return;
    let modified = false;
    const updated = goals.map(g => {
      if (g.metric === "general") return g;
      const calculatedVal = calculateMetricProgress(g.metric, g.type);
      if (g.currentValue !== calculatedVal) {
        modified = true;
        const completed = calculatedVal >= g.targetValue;
        return { ...g, currentValue: calculatedVal, completed };
      }
      return g;
    });

    if (modified) {
      saveGoals(updated);
    }
  }, [logs, plans, goals.length]);

  // 4. Handle creation actions
  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;

    // Set auto-date
    let defaultDueDate = goalDueDate;
    if (!defaultDueDate) {
      const days = goalType === "daily" ? 1 : goalType === "weekly" ? 7 : 30;
      defaultDueDate = new Date(Date.now() + 86400000 * days).toISOString().split("T")[0];
    }

    const newGoal: StudentGoal = {
      id: `goal-${Date.now()}`,
      type: goalType,
      title: goalTitle.trim(),
      metric: goalMetric,
      targetValue: goalTargetValue,
      currentValue: goalMetric !== "general" ? calculateMetricProgress(goalMetric, goalType) : 0,
      completed: false,
      dueDate: defaultDueDate,
      createdAt: new Date().toISOString()
    };

    if (newGoal.metric !== "general") {
      newGoal.completed = newGoal.currentValue >= newGoal.targetValue;
    }

    const updated = [newGoal, ...goals];
    saveGoals(updated);

    // Reset Form
    setGoalTitle("");
    setGoalTargetValue(30);
    setGoalDueDate("");
    setShowAddGoal(false);
  };

  const handleDeleteGoal = (id: string) => {
    const updated = goals.filter(g => g.id !== id);
    saveGoals(updated);
  };

  const handleToggleGoalManual = (id: string) => {
    const updated = goals.map(g => {
      if (g.id === id) {
        const nextCompleted = !g.completed;
        return { 
          ...g, 
          completed: nextCompleted, 
          currentValue: nextCompleted ? g.targetValue : 0 
        };
      }
      return g;
    });
    saveGoals(updated);
  };

  // Exam add actions
  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examSubject.trim() || !examTitle.trim() || !examDate) return;

    const added: Exam = {
      id: `exam-${Date.now()}`,
      subject: examSubject.trim(),
      title: examTitle.trim(),
      date: examDate
    };

    const updated = [...exams, added].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    saveExams(updated);

    setExamSubject("");
    setExamTitle("");
    setExamDate("");
    setShowAddExam(false);
  };

  const handleDeleteExam = (id: string) => {
    const updated = exams.filter(e => e.id !== id);
    saveExams(updated);
  };

  // 5. Invoke AI Goal Monitor & Pacing optimizer
  const handleRunAIMonitor = async () => {
    setLoadingAI(true);
    setAiError(null);
    try {
      const res = await fetch("/api/monitor-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goals,
          exams,
          logs,
          user
        })
      });

      if (!res.ok) {
        throw new Error("Server failed to compute recommendations.");
      }

      const data = await res.json();
      setAiInsights(data);
      localStorage.setItem(`study_buddy_ai_goals_${user.uid}`, JSON.stringify(data));
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "An error occurred while communicating with the AI Study Coach.");
    } finally {
      setLoadingAI(false);
    }
  };

  // Active Tab Filter
  const filteredGoals = goals.filter(g => g.type === activeGoalTab);

  return (
    <div className="space-y-8 text-left animate-fade-in" id="goals-manager-wrapper">
      
      {/* 1. Header Display Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-900 text-white p-8 md:p-10 shadow-md">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="absolute left-1/3 top-1/2 w-48 h-48 bg-indigo-600/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-widest font-extrabold text-indigo-400 font-mono block">
              COGNITIVE TARGET SYSTEM
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Goal & Revision Center
            </h1>
            <p className="text-slate-350 text-xs md:text-sm max-w-xl leading-relaxed">
              Define daily, weekly, and monthly milestones. Request AI monitoring to dynamically evaluate your study pacing, calculate optimal prep targets, and adjust revision schedules based on upcoming exams.
            </p>
          </div>

          <button
            onClick={handleRunAIMonitor}
            disabled={loadingAI}
            className="self-start md:self-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 text-white font-bold text-xs rounded-2xl shadow-sm hover:shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Sparkles className={`w-4 h-4 ${loadingAI ? "animate-spin" : ""}`} />
            {loadingAI ? "AI Pacing Analysis..." : "Optimize Pacing with AI"}
          </button>
        </div>
      </div>

      {/* 2. Top-level dashboard grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Goals list & management (7/12 width) */}
        <div className="lg:col-span-7 space-y-6">
          
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-6">
            
            {/* Header + Add Button */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 tracking-tight">Active Academic Goals</h2>
                  <p className="text-[11px] text-slate-400">Track and complete metric-driven or custom milestones</p>
                </div>
              </div>
              
              <button
                onClick={() => setShowAddGoal(!showAddGoal)}
                className="px-3 py-1.5 bg-indigo-50 text-indigo-650 hover:bg-indigo-100 font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                New Goal
              </button>
            </div>

            {/* Collapsible Add Goal Form */}
            <AnimatePresence>
              {showAddGoal && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddGoal}
                  className="space-y-4 p-4.5 bg-slate-50 border border-slate-100 rounded-2xl overflow-hidden"
                >
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Configure New Learning Target</h3>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Goal Description</label>
                      <input
                        type="text"
                        placeholder="e.g., Read biology notes on cells"
                        value={goalTitle}
                        onChange={(e) => setGoalTitle(e.target.value)}
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Timeframe Type</label>
                      <select
                        value={goalType}
                        onChange={(e) => setGoalType(e.target.value as GoalType)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="daily">Daily Target</option>
                        <option value="weekly">Weekly Target</option>
                        <option value="monthly">Monthly Target</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Metric Linkage</label>
                      <select
                        value={goalMetric}
                        onChange={(e) => {
                          setGoalMetric(e.target.value as GoalMetric);
                          if (e.target.value === "minutes") setGoalTargetValue(45);
                          else if (e.target.value === "quizzes") setGoalTargetValue(2);
                          else if (e.target.value === "tasks") setGoalTargetValue(3);
                          else setGoalTargetValue(1);
                        }}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="minutes">Minutes Studied (Auto Sync)</option>
                        <option value="tasks">Tasks Completed (Auto Sync)</option>
                        <option value="quizzes">Quizzes Logged (Auto Sync)</option>
                        <option value="general">Custom General Goal (Manual Check)</option>
                      </select>
                    </div>

                    {goalMetric !== "general" ? (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Target Value ({goalMetric === "minutes" ? "mins" : "count"})
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="2000"
                          value={goalTargetValue}
                          onChange={(e) => setGoalTargetValue(Number(e.target.value))}
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-indigo-500 font-mono"
                          required
                        />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Due Date</label>
                        <input
                          type="date"
                          value={goalDueDate}
                          onChange={(e) => setGoalDueDate(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2.5 pt-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAddGoal(false)}
                      className="flex-1 py-1.5 bg-slate-200 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg cursor-pointer transition-colors text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs transition-colors text-center"
                    >
                      Create Goal
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Timeframe selector tabs */}
            <div className="flex bg-slate-100/60 p-1 rounded-xl border border-slate-200/20">
              {(["daily", "weekly", "monthly"] as GoalType[]).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveGoalTab(tab)}
                  className={`flex-1 py-2 text-xs font-bold capitalize rounded-lg cursor-pointer transition-all ${
                    activeGoalTab === tab
                      ? "bg-white text-indigo-650 shadow-xs border border-slate-100"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {tab} Goals
                </button>
              ))}
            </div>

            {/* Goals Render list */}
            <div className="space-y-3">
              {filteredGoals.length === 0 ? (
                <div className="py-12 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200/40">
                  <Target className="w-8 h-8 text-slate-300 mx-auto mb-2 animate-pulse" />
                  <p className="text-xs font-bold text-slate-700">No active {activeGoalTab} goals set.</p>
                  <p className="text-[11px] text-slate-405 max-w-xs mx-auto mt-0.5">
                    Click "New Goal" above to configure custom checkboxes or sync with auto minutes tracking.
                  </p>
                </div>
              ) : (
                filteredGoals.map((goal) => {
                  const percent = Math.min(Math.round((goal.currentValue / goal.targetValue) * 100), 100);
                  const isMetric = goal.metric !== "general";
                  
                  return (
                    <div 
                      key={goal.id} 
                      className={`p-4 bg-slate-50/80 border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:bg-slate-50 ${
                        goal.completed ? "border-indigo-150 bg-indigo-50/5" : "border-slate-100"
                      }`}
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        {/* Toggle Checkbox */}
                        <button
                          type="button"
                          onClick={() => handleToggleGoalManual(goal.id)}
                          className={`mt-0.5 w-5 h-5 rounded-full border cursor-pointer flex items-center justify-center shrink-0 transition-all ${
                            goal.completed 
                              ? "bg-indigo-600 border-indigo-650 text-white" 
                              : "border-slate-300 hover:border-indigo-500 hover:bg-indigo-50/50 bg-white"
                          }`}
                          title={isMetric ? "Auto-synced with progress logs. Click to toggle manual completion overrides." : "Mark complete"}
                        >
                          {goal.completed && <CheckCircle2 className="w-4.5 h-4.5" />}
                        </button>

                        <div className="space-y-1 flex-1 min-w-0">
                          <h4 className={`text-xs font-bold text-slate-850 leading-snug break-words ${goal.completed ? "line-through text-slate-400" : ""}`}>
                            {goal.title}
                          </h4>
                          
                          {/* Subtitles: metrics detail */}
                          <div className="flex items-center flex-wrap gap-2 text-[10px] text-slate-400 font-bold">
                            {isMetric ? (
                              <span className="bg-indigo-50 border border-indigo-100/50 text-indigo-600 px-2 py-0.5 rounded-full font-mono font-black uppercase">
                                PROGRESS: {goal.currentValue} / {goal.targetValue} {goal.metric === "minutes" ? "mins" : goal.metric}
                              </span>
                            ) : (
                              <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-mono uppercase">
                                GENERAL GOAL
                              </span>
                            )}
                            {goal.dueDate && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Due: {goal.dueDate}
                              </span>
                            )}
                          </div>

                          {/* Mini Progress bar for metrics */}
                          {isMetric && (
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                              <div 
                                className="h-full bg-indigo-600 rounded-full transition-all duration-550" 
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                        {isMetric && (
                          <span className="text-xs font-bold font-mono text-indigo-600">
                            {percent}%
                          </span>
                        )}
                        <button
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="p-1.5 text-slate-350 hover:text-rose-500 cursor-pointer rounded-lg hover:bg-slate-100/60 transition-colors"
                          title="Delete goal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>

          {/* Dynamic AI Monitor and Adjustments Panel */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 tracking-tight">AI Goal Monitor & Pacing Optimizer</h2>
                  <p className="text-[11px] text-slate-400">Dynamic diagnostics and adjustment recommendations</p>
                </div>
              </div>

              {aiInsights && (
                <button
                  onClick={handleRunAIMonitor}
                  disabled={loadingAI}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer transition-colors"
                  title="Recalculate AI Optimization"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingAI ? "animate-spin" : ""}`} />
                </button>
              )}
            </div>

            {loadingAI ? (
              <div className="space-y-4 py-8 text-center">
                <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                  <svg className="animate-spin h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800">Gemini Study Buddy is analyzing your progress...</p>
                  <p className="text-[10px] text-slate-405 max-w-sm mx-auto leading-relaxed">
                    Crunching goals completion, scanning study logs, calculating remaining exam countdowns, and designing tailored daily preparation targets.
                  </p>
                </div>
              </div>
            ) : aiError ? (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex gap-3 text-left">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-black text-rose-800">Analysis Interrupted</h4>
                  <p className="text-[11px] text-rose-600 mt-1">{aiError}</p>
                </div>
              </div>
            ) : !aiInsights ? (
              <div className="py-10 text-center bg-indigo-50/15 border border-dashed border-indigo-100 rounded-2xl px-6">
                <Sparkles className="w-8 h-8 text-indigo-500 mx-auto mb-2.5 animate-bounce" />
                <h3 className="text-xs font-bold text-indigo-950">Unlock Intelligent Study Pacing</h3>
                <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                  Let the AI evaluate your actual tracked history against target exams and current goals. Our model will compute custom pacing adjustments, dynamic daily target rates, and structured study drills.
                </p>
                <button
                  onClick={handleRunAIMonitor}
                  className="mt-4 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] rounded-xl cursor-pointer shadow-xs transition-colors"
                >
                  Generate Initial Optimization
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* A. Status Analysis */}
                <div className="p-4 bg-indigo-50/20 border border-indigo-100/30 rounded-2xl space-y-2">
                  <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest font-mono block">
                    AI GOAL CRITIQUE
                  </span>
                  <p className="text-xs font-medium text-indigo-950 leading-relaxed">
                    {aiInsights.goalStatusAnalysis}
                  </p>
                </div>

                {/* B. Recommended Goal Adjustments */}
                <div className="space-y-3">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">
                    RECOMMENDED ADJUSTMENTS
                  </span>
                  <div className="grid grid-cols-1 gap-2.5">
                    {aiInsights.recommendedAdjustments.map((adjustment, i) => (
                      <div 
                        key={i} 
                        className="p-3 bg-slate-50 border border-slate-100 hover:border-indigo-100 rounded-xl flex gap-3 text-left transition-all"
                      >
                        <div className="w-5 h-5 bg-indigo-50 text-indigo-650 rounded-lg flex items-center justify-center font-mono text-[10px] font-bold shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <p className="text-xs text-slate-700 font-medium leading-relaxed">
                          {adjustment}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* C. Suggested Revision Schedule */}
                <div className="space-y-3">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">
                    SUGGESTED REVISION SCHEDULE
                  </span>
                  <div className="space-y-2">
                    {aiInsights.suggestedRevisionSchedule.map((sched, idx) => (
                      <div 
                        key={idx} 
                        className="p-3 bg-indigo-50/5 border border-indigo-100/20 rounded-xl flex items-start justify-between gap-3 text-left"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-black text-indigo-650 bg-indigo-50 px-2 py-0.5 rounded-md font-mono uppercase">
                              {sched.day}
                            </span>
                            <span className="text-[11px] font-black text-slate-800">{sched.topic}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium leading-normal pl-1">
                            {sched.activity}
                          </p>
                        </div>
                        <span className="text-[10px] font-black font-mono text-slate-550 shrink-0 bg-slate-100/70 px-2 py-0.5 rounded-md">
                          {sched.durationMinutes} mins
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

          </div>

        </div>

        {/* RIGHT COLUMN: Upcoming exams countdown & Daily targets (5/12 width) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Daily prep targets (dynamic calculated) */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-5">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block text-left">
              DAILY PREPARATION TARGET
            </span>

            {aiInsights ? (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center space-y-1">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest font-mono block">STUDY TIME</span>
                    <span className="text-2xl font-black text-indigo-600 font-mono block">
                      {aiInsights.dailyPrepTarget.studyMinutes}
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">Minutes target</span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center space-y-1">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest font-mono block">TASKS QUOTA</span>
                    <span className="text-2xl font-black text-slate-800 font-mono block">
                      {aiInsights.dailyPrepTarget.tasksCount}
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">Tasks to complete</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono pl-1">FOCUS AREAS</span>
                  <div className="flex flex-wrap gap-1.5">
                    {aiInsights.dailyPrepTarget.focusAreas.map((area, idx) => (
                      <span 
                        key={idx} 
                        className="text-[10px] font-bold text-indigo-650 bg-indigo-50 border border-indigo-100/50 px-2.5 py-1 rounded-lg font-mono uppercase"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 bg-amber-50/50 border border-amber-100/40 rounded-2xl">
                  <span className="text-[9px] font-extrabold text-amber-800 uppercase tracking-wider block font-mono">AI INSIGHT RATIONALE</span>
                  <p className="text-[11px] text-slate-600 leading-relaxed mt-1 font-medium">
                    {aiInsights.dailyPrepTarget.rationale}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center space-y-1">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest font-mono block">STUDY TIME</span>
                    <span className="text-2xl font-black text-slate-400 font-mono block">
                      {user.dailyGoalMinutes}
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">Standard goal</span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center space-y-1">
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest font-mono block">TASKS QUOTA</span>
                    <span className="text-2xl font-black text-slate-400 font-mono block">
                      2
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">Tasks recommendation</span>
                  </div>
                </div>

                <p className="text-[10px] text-slate-400 text-center leading-normal pt-2">
                  Generate AI Goals pacing recommendations using the optimize button to calculate customized exam-readiness preparation rates.
                </p>
              </div>
            )}
          </div>

          {/* Upcoming exams countdown display */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-5">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-50 text-indigo-650 rounded-xl">
                  <Calendar className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Upcoming Exam Countdowns</h3>
                  <p className="text-[10px] text-slate-400">Chronological list of review targets</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddExam(!showAddExam)}
                className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-650 rounded-lg cursor-pointer transition-all"
                title="Schedule Exam Date"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Expandable Add Exam Form */}
            <AnimatePresence>
              {showAddExam && (
                <motion.form 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddExam}
                  className="space-y-3.5 p-4 bg-slate-50 border border-slate-100 rounded-2xl overflow-hidden text-left"
                >
                  <h4 className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">Configure Exam Deadline</h4>
                  
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Subject Discipline</label>
                    <select
                      value={examSubject}
                      onChange={(e) => setExamSubject(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    >
                      <option value="">Select Curriculum Field</option>
                      {user.subjects.map((sub, idx) => (
                        <option key={idx} value={sub}>{sub}</option>
                      ))}
                      <option value="General Studies">General Studies</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Exam Label / Title</label>
                    <input
                      type="text"
                      placeholder="e.g., Midterm Evaluation"
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      className="w-full px-3.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Scheduled Date</label>
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-all shadow-2xs"
                  >
                    Deploy Exam Countdown
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Exams list */}
            <div className="space-y-3">
              {exams.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No upcoming academic exams scheduled. Add one above!</p>
              ) : (
                exams.map((exam) => {
                  const daysLeft = Math.ceil(
                    (new Date(exam.date).getTime() - new Date().setHours(0, 0, 0, 0)) / (86400000)
                  );

                  return (
                    <div 
                      key={exam.id}
                      className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1 text-left min-w-0">
                        <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100/50 px-2 py-0.5 rounded-full font-mono">
                          {exam.subject}
                        </span>
                        <h4 className="text-xs font-black text-slate-800 leading-snug break-words">
                          {exam.title}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-medium font-mono flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {exam.date}
                        </span>
                      </div>

                      <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                        <button
                          onClick={() => handleDeleteExam(exam.id)}
                          className="text-slate-300 hover:text-rose-500 cursor-pointer p-0.5 transition-colors"
                          title="Delete countdown"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="space-y-0.5">
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full font-mono uppercase ${
                            daysLeft <= 2 
                              ? "bg-rose-50 border border-rose-100 text-rose-600 animate-pulse" 
                              : daysLeft <= 7 
                              ? "bg-amber-50 border border-amber-100 text-amber-600"
                              : "bg-slate-100 border border-slate-150 text-slate-600"
                          }`}>
                            {daysLeft === 0 ? "Today!" : daysLeft < 0 ? "Completed" : `In ${daysLeft} days`}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold font-mono block text-right mt-1">
                            {daysLeft > 0 ? `${daysLeft} remaining` : daysLeft === 0 ? "Deadline today" : "Archived"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

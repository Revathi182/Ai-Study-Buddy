/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { StudyPlan, StudySessionLog } from "../types";
import { 
  AreaChart,
  Area,
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { 
  Trophy, 
  TrendingUp, 
  Clock, 
  CheckCircle, 
  Download, 
  Upload, 
  HelpCircle,
  Lightbulb,
  Zap,
  Flame,
  Target,
  Award,
  Calendar,
  Activity,
  Sparkles,
  ChevronRight,
  BookOpen
} from "lucide-react";
import { motion } from "motion/react";

interface ProgressTrackerProps {
  user: { uid: string; displayName: string; xp: number; streak: number; level: number } | null;
  plans: StudyPlan[];
  logs: StudySessionLog[];
  onImportData: (data: string) => void;
  onExportData: () => void;
  onClearAll: () => void;
}

export default function ProgressTracker({
  user,
  plans,
  logs,
  onImportData,
  onExportData,
  onClearAll,
}: ProgressTrackerProps) {
  const [importText, setImportText] = useState("");
  const [showImportArea, setShowImportArea] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  
  // Chart view: 'weekly' | 'monthly'
  const [chartTimeframe, setChartTimeframe] = useState<"weekly" | "monthly">("weekly");
  // Active detail tab: 'overview' | 'subjects' | 'quizzes'
  const [activeSubView, setActiveSubView] = useState<"overview" | "subjects" | "quizzes">("overview");

  // Local feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // 1. Math Analytics Calculations
  const totalPlansCount = plans.length;
  const completedPlansCount = plans.filter((p) => p.currentProgress === 100).length;

  // Study hours
  const totalMinutesStudied = logs.reduce((acc, log) => acc + log.minutesStudied, 0);
  const totalHours = (totalMinutesStudied / 60).toFixed(1);

  // Completed tasks count
  let totalTasksCount = 0;
  let completedTasksCount = 0;
  plans.forEach((plan) => {
    plan.milestones.forEach((milestone) => {
      milestone.tasks.forEach((task) => {
        totalTasksCount++;
        if (task.completed) completedTasksCount++;
      });
    });
  });

  // Quiz calculations
  const totalQuizzesTaken = logs.reduce((acc, log) => acc + log.quizzesTaken, 0);
  const quizScores = logs.filter((log) => log.averageScore !== undefined).map((l) => l.averageScore as number);
  const averageQuizScore = quizScores.length > 0 
    ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)
    : 0;

  // Streak representation
  const activeStreak = user?.streak ?? (logs.length > 0 ? 1 : 0);

  // 2. Continuous Calendar Datasets (To prevent empty spaces in curves)
  // Weekly View: last 7 days from today
  const getWeeklyDataset = () => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const matchingLogs = logs.filter((l) => l.date === dateStr);
      
      const minutes = matchingLogs.reduce((sum, l) => sum + l.minutesStudied, 0);
      const tasks = matchingLogs.reduce((sum, l) => sum + l.tasksCompleted, 0);
      const quizzes = matchingLogs.reduce((sum, l) => sum + l.quizzesTaken, 0);
      const scores = matchingLogs.filter((l) => l.averageScore !== undefined).map((l) => l.averageScore as number);
      const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

      // Calculate daily productivity score: based on focus minutes (up to 60m), tasks completed, and quizzes taken
      const dayProductivity = Math.min(100, Math.round(
        (minutes / 60) * 40 + (tasks * 20) + (quizzes * 25) + (avgScore ? (avgScore / 100) * 15 : 0)
      ));

      data.push({
        date: dateStr,
        dayLabel: d.toLocaleDateString("en-US", { weekday: "short" }),
        minutes,
        hours: parseFloat((minutes / 60).toFixed(1)),
        tasks,
        quizzes,
        avgScore,
        productivity: dayProductivity
      });
    }
    return data;
  };

  // Monthly View: last 30 days grouped into 4 weeks or showing 30-day continuous scroll
  const getMonthlyDataset = () => {
    const data = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const matchingLogs = logs.filter((l) => l.date === dateStr);
      
      const minutes = matchingLogs.reduce((sum, l) => sum + l.minutesStudied, 0);
      const tasks = matchingLogs.reduce((sum, l) => sum + l.tasksCompleted, 0);
      const quizzes = matchingLogs.reduce((sum, l) => sum + l.quizzesTaken, 0);
      
      data.push({
        date: dateStr,
        dayLabel: d.getDate().toString(),
        minutes,
        hours: parseFloat((minutes / 60).toFixed(1)),
        tasks,
        quizzes,
      });
    }
    return data;
  };

  const weeklyData = getWeeklyDataset();
  const monthlyData = getMonthlyDataset();

  // Active dataset for the study duration graph
  const activeFocusDataset = chartTimeframe === "weekly" ? weeklyData : monthlyData;

  // 3. Subject-wise Progress breakdown
  const getSubjectWiseStats = () => {
    const subjectMap: { [key: string]: { totalPlans: number; completedPlans: number; totalTasks: number; completedTasks: number; totalProgress: number } } = {};
    
    // Aggregate from plans
    plans.forEach((plan) => {
      const sub = plan.subject || "General Study";
      if (!subjectMap[sub]) {
        subjectMap[sub] = { totalPlans: 0, completedPlans: 0, totalTasks: 0, completedTasks: 0, totalProgress: 0 };
      }
      subjectMap[sub].totalPlans++;
      if (plan.currentProgress === 100) subjectMap[sub].completedPlans++;
      subjectMap[sub].totalProgress += plan.currentProgress;

      plan.milestones.forEach((milestone) => {
        milestone.tasks.forEach((task) => {
          subjectMap[sub].totalTasks++;
          if (task.completed) subjectMap[sub].completedTasks++;
        });
      });
    });

    // Format for charts/lists
    const list = Object.keys(subjectMap).map((sub) => {
      const item = subjectMap[sub];
      const avgProgress = item.totalPlans > 0 ? Math.round(item.totalProgress / item.totalPlans) : 0;
      const taskCompletionRate = item.totalTasks > 0 ? Math.round((item.completedTasks / item.totalTasks) * 100) : 0;
      
      return {
        subject: sub,
        plansCount: item.totalPlans,
        completedPlans: item.completedPlans,
        tasksCount: item.totalTasks,
        completedTasks: item.completedTasks,
        averageProgress: avgProgress,
        taskCompletionRate
      };
    });

    // Provide placeholder standard subjects if none exist to demonstrate dashboard depth
    if (list.length === 0) {
      return [
        { subject: "Computer Science", plansCount: 1, completedPlans: 0, tasksCount: 5, completedTasks: 1, averageProgress: 25, taskCompletionRate: 20 },
        { subject: "Cognitive Science", plansCount: 1, completedPlans: 0, tasksCount: 3, completedTasks: 1, averageProgress: 40, taskCompletionRate: 33 },
        { subject: "Mathematics", plansCount: 0, completedPlans: 0, tasksCount: 0, completedTasks: 0, averageProgress: 0, taskCompletionRate: 0 }
      ];
    }
    return list;
  };

  const subjectStats = getSubjectWiseStats();

  // 4. Learning Streak Calendar Checkmarks
  const getStreakCalendar = () => {
    const days = [];
    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const hasStudied = logs.some((l) => l.date === dateStr && l.minutesStudied > 0);
      
      days.push({
        dayName: weekdays[d.getDay()],
        dayNum: d.getDate(),
        isToday: i === 0,
        active: hasStudied
      });
    }
    return days;
  };

  const streakCalendar = getStreakCalendar();

  // 5. Productivity Score Calculations
  // Productivity Score: average dayProductivity of the last 7 calendar days
  const activeProductivityScore = Math.max(10, Math.round(
    weeklyData.reduce((sum, d) => sum + d.productivity, 0) / 7
  ));

  const getProductivityTier = (score: number) => {
    if (score >= 85) return { label: "Elite Hyper-Focus", color: "text-emerald-500", desc: "You are mastering target topics at maximum cognitive throughput." };
    if (score >= 60) return { label: "Productive Momentum", color: "text-indigo-500", desc: "Solid habit formation! Keep updating retrieval plans daily." };
    if (score >= 30) return { label: "Steady Learning Phase", color: "text-amber-500", desc: "Paced progress. Consistent active testing keeps curves stable." };
    return { label: "Warm-Up Mode", color: "text-slate-400", desc: "Start strong! Clear a milestone task or take an AI Quiz to build state." };
  };

  const prodTier = getProductivityTier(activeProductivityScore);

  // 6. Correctness donut ratio
  const pieData = [
    { name: "Correct Answers", value: averageQuizScore || 75, color: "#6366f1" },
    { name: "Errors Remedied", value: 100 - (averageQuizScore || 75), color: "#fda4af" }
  ];

  // 7. Interactive feedback advice
  const getDetailedAIAdvice = () => {
    if (totalMinutesStudied === 0) {
      return {
        title: "Cold-Start Cognitive Diagnostic",
        advice: "Establish your daily learning baseline. Create a subject roadmap and log at least 15 minutes of Concept Explainer reviews today.",
        icon: Sparkles
      };
    }
    if (activeProductivityScore > 80) {
      return {
        title: "Advanced Retrieval Synthesis",
        advice: "Outstanding productivity! Your working memory capacity is peaked. Switch to 'Deep Dive' AI chat drills and write conceptual summaries.",
        icon: Target
      };
    }
    if (averageQuizScore < 70 && averageQuizScore > 0) {
      return {
        title: "Recall Consolidation Recommended",
        advice: "Your quiz score suggests some passive reading habits. Apply active recall: hide answers, self-test first, then check flashcard hints.",
        icon: Lightbulb
      };
    }
    return {
      title: "Spaced Repetition Integration",
      advice: "Review unmastered Leitner boxes! Days 2-4 represent the steepest drop in forgetting curve retention if not reinforced.",
      icon: Activity
    };
  };

  const detailedAdvice = getDetailedAIAdvice();

  // Handle data actions
  const handleImport = () => {
    try {
      setImportError(null);
      if (!importText.trim()) {
        throw new Error("Data entry area is empty.");
      }
      onImportData(importText);
      setShowImportArea(false);
      setImportText("");
      triggerToast("Study profile and study logs restored successfully!");
    } catch (err: any) {
      setImportError(err.message || "Invalid JSON structure. Verify backup string format.");
    }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12" id="detailed-analytics-dashboard">
      
      {/* Dynamic Toast feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 border border-slate-800 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-400" />
          {toastMessage}
        </div>
      )}

      {/* DASHBOARD HERO HEADER */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 rounded-3xl p-6 md:p-8 text-white shadow-md border border-slate-800/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl -mr-24 -mt-24"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -ml-24 -mb-24"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="px-3 py-1 bg-indigo-500/20 text-indigo-300 text-[9px] font-bold uppercase tracking-wider rounded-full border border-indigo-400/20">
              Interactive Stats Hub
            </span>
            <h2 className="text-xl md:text-3xl font-black tracking-tight">
              Performance Analytics & Mastery Map
            </h2>
            <p className="text-xs text-slate-300 max-w-xl font-medium leading-relaxed">
              Track focus hours, check daily learning streaks, inspect forgetting curves, and view diagnostic quiz correct/wrong ratios.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setActiveSubView("overview")}
              className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-all ${
                activeSubView === "overview" ? "bg-white text-indigo-950" : "bg-slate-800/60 hover:bg-slate-800 text-slate-200"
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveSubView("subjects")}
              className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-all ${
                activeSubView === "subjects" ? "bg-white text-indigo-950" : "bg-slate-800/60 hover:bg-slate-800 text-slate-200"
              }`}
            >
              Subjects
            </button>
            <button
              onClick={() => setActiveSubView("quizzes")}
              className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer transition-all ${
                activeSubView === "quizzes" ? "bg-white text-indigo-950" : "bg-slate-800/60 hover:bg-slate-800 text-slate-200"
              }`}
            >
              Quizzes & Recall
            </button>
          </div>
        </div>
      </div>

      {/* OVERVIEW KEY PERFORMANCE CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        
        {/* Study Hours Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-all hover:border-indigo-100">
          <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono">Study Hours</span>
            <span className="text-xl font-black text-slate-900 font-mono">{totalHours} hrs</span>
            <span className="text-[9px] text-indigo-600 font-semibold block mt-0.5">{totalMinutesStudied} total min</span>
          </div>
        </div>

        {/* Learning Streak Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-all hover:border-amber-100">
          <div className="p-3.5 bg-orange-50 text-orange-600 rounded-xl shrink-0">
            <Flame className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono">Study Streak</span>
            <span className="text-xl font-black text-slate-900 font-mono">{activeStreak} Days</span>
            <span className="text-[9px] text-amber-600 font-semibold block mt-0.5">Keep learning daily!</span>
          </div>
        </div>

        {/* Completed Chapters Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-all hover:border-emerald-100">
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono">Tasks Complete</span>
            <span className="text-xl font-black text-slate-900 font-mono">
              {completedTasksCount}/{totalTasksCount}
            </span>
            <span className="text-[9px] text-emerald-600 font-semibold block mt-0.5">
              {plans.length} active roadmap{plans.length !== 1 && "s"}
            </span>
          </div>
        </div>

        {/* Average Quiz Score Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-all hover:border-rose-100">
          <div className="p-3.5 bg-rose-50 text-rose-600 rounded-xl shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono">Average Score</span>
            <span className="text-xl font-black text-slate-900 font-mono">{averageQuizScore}%</span>
            <span className="text-[9px] text-rose-600 font-semibold block mt-0.5">
              Across {totalQuizzesTaken} quiz{totalQuizzesTaken !== 1 && "zes"}
            </span>
          </div>
        </div>

        {/* Productivity Score Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-all hover:border-indigo-100">
          <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block font-mono">Productivity</span>
            <span className="text-xl font-black text-slate-900 font-mono">{activeProductivityScore}/100</span>
            <span className="text-[9px] text-indigo-500 font-semibold block mt-0.5 truncate max-w-[120px]">{prodTier.label}</span>
          </div>
        </div>

      </div>

      {/* DYNAMIC SUBVIEWS */}
      {activeSubView === "overview" && (
        <div className="space-y-8 animate-fade-in">
          
          {/* CHARTS LAYER: STUDY HOURS GRAPH (WEEKLY / MONTHLY CONTROLS) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* FOCUS GRAPH COLUMN (2) */}
            <div className="lg:col-span-2 bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-0.5">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-indigo-500" />
                    Cognitive Focus Time Analytics
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                    Showing daily study minutes logged across your study sessions
                  </p>
                </div>

                {/* Timeframe Toggles */}
                <div className="bg-slate-100 p-1 rounded-xl flex items-center shrink-0">
                  <button
                    onClick={() => setChartTimeframe("weekly")}
                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg cursor-pointer transition-all ${
                      chartTimeframe === "weekly" ? "bg-white text-indigo-600 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Weekly Graph
                  </button>
                  <button
                    onClick={() => setChartTimeframe("monthly")}
                    className={`px-3 py-1.5 text-[10px] font-bold rounded-lg cursor-pointer transition-all ${
                      chartTimeframe === "monthly" ? "bg-white text-indigo-600 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Monthly Graph
                  </button>
                </div>
              </div>

              {/* Area Chart representation */}
              <div className="h-72">
                {logs.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs font-normal gap-2">
                    <Clock className="w-8 h-8 text-slate-300 animate-pulse" />
                    <span>No study logs found. Complete study tasks to chart focus spikes!</span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={activeFocusDataset} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="focusGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        dataKey="dayLabel" 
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
                        unit="m"
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "#0f172a", 
                          borderRadius: "12px", 
                          color: "#fff", 
                          fontSize: "11px",
                          border: "none",
                          boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)"
                        }}
                      />
                      <Area 
                        name="Minutes Studied"
                        type="monotone" 
                        dataKey="minutes" 
                        stroke="#6366f1" 
                        strokeWidth={2.5} 
                        fillOpacity={1}
                        fill="url(#focusGradient)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* PRODUCTIVITY METER COLUMN (1) */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-0.5 border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-indigo-500" />
                  Productivity Score
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Multi-factor learning efficiency index</p>
              </div>

              {/* Dynamic Ring Visualization */}
              <div className="flex flex-col items-center justify-center py-2 space-y-3 relative">
                <div className="w-36 h-36 flex items-center justify-center relative">
                  {/* Outer circle track */}
                  <svg className="absolute w-full h-full transform -rotate-90">
                    <circle cx="72" cy="72" r="58" stroke="#f1f5f9" strokeWidth="10" fill="transparent" />
                    <circle 
                      cx="72" 
                      cy="72" 
                      r="58" 
                      stroke="#6366f1" 
                      strokeWidth="10" 
                      fill="transparent" 
                      strokeDasharray={2 * Math.PI * 58}
                      strokeDasharray-percent={activeProductivityScore}
                      strokeDashoffset={2 * Math.PI * 58 * (1 - activeProductivityScore / 100)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="text-center relative z-10 space-y-0.5">
                    <span className="text-3xl font-black text-slate-950 font-mono">{activeProductivityScore}%</span>
                    <span className="text-[8px] font-extrabold text-indigo-600 uppercase tracking-widest block">Index Score</span>
                  </div>
                </div>

                <div className="text-center max-w-xs space-y-1">
                  <h4 className={`text-xs font-bold ${prodTier.color}`}>{prodTier.label}</h4>
                  <p className="text-[10px] text-slate-450 leading-relaxed font-medium">
                    {prodTier.desc}
                  </p>
                </div>
              </div>

              {/* Factors list */}
              <div className="bg-slate-50 rounded-2xl p-3 flex justify-around text-center border border-slate-100/30">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-bold block">Focus</span>
                  <span className="text-xs font-bold text-slate-800 font-mono">{totalHours}h</span>
                </div>
                <div className="w-px bg-slate-200"></div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-bold block">Tasks</span>
                  <span className="text-xs font-bold text-slate-800 font-mono">{completedTasksCount}</span>
                </div>
                <div className="w-px bg-slate-200"></div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-400 font-bold block">Streak</span>
                  <span className="text-xs font-bold text-slate-800 font-mono">{activeStreak}d</span>
                </div>
              </div>

            </div>

          </div>

          {/* SECOND BLOCK: STREAK CALENDAR & SMART DYNAMIC RECOMMENDATIONS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* STREAK CALENDAR */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
                <div className="space-y-0.5">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-orange-500" />
                    7-Day Study Calendar
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Maintain consecutive active study days</p>
                </div>
                <span className="px-2 py-0.5 bg-orange-50 border border-orange-150 text-orange-700 text-[9px] font-extrabold rounded-lg tracking-wider">
                  STREAK: {activeStreak}D
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {streakCalendar.map((day, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3 rounded-2xl text-center border flex flex-col items-center justify-between gap-2 transition-all ${
                      day.active 
                        ? "bg-gradient-to-br from-amber-50 to-orange-50/50 border-orange-200 shadow-3xs" 
                        : "bg-slate-50/60 border-slate-100"
                    } ${day.isToday ? "ring-2 ring-indigo-500 ring-offset-2" : ""}`}
                  >
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{day.dayName}</span>
                    
                    <div className="w-8 h-8 rounded-full flex items-center justify-center">
                      {day.active ? (
                        <Flame className="w-5 h-5 text-orange-500 drop-shadow-xs fill-orange-500" />
                      ) : (
                        <div className="w-2.5 h-2.5 bg-slate-200 rounded-full"></div>
                      )}
                    </div>

                    <span className={`text-[10px] font-bold block ${day.active ? "text-orange-700" : "text-slate-500"}`}>{day.dayNum}</span>
                  </div>
                ))}
              </div>

              <div className="bg-slate-50 p-3 rounded-xl flex items-center gap-2 text-[10px] text-slate-500 font-semibold">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Study daily for 10 consecutive days to unlock the <strong>Deep Focus Achiever</strong> medal!</span>
              </div>
            </div>

            {/* AI COMPASS / ANALYTICS ADVICE */}
            <div className="bg-slate-950 text-white rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4 border border-slate-800 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/5 rounded-full blur-2xl -mr-16 -mt-16"></div>
              
              <div className="space-y-3 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="p-2 bg-indigo-500/20 text-indigo-300 rounded-xl">
                    <detailedAdvice.icon className="w-4 h-4 text-indigo-300" />
                  </span>
                  <div>
                    <span className="text-[8px] font-bold uppercase tracking-widest text-indigo-300 font-mono">Cognitive Recommendation</span>
                    <h4 className="text-xs font-extrabold text-slate-100">{detailedAdvice.title}</h4>
                  </div>
                </div>

                <p className="text-xs text-slate-300 font-medium leading-relaxed pl-1 pt-1">
                  "{detailedAdvice.advice}"
                </p>
              </div>

              <div className="bg-indigo-950/40 border border-indigo-900/40 p-3.5 rounded-2xl flex items-center justify-between text-[11px] font-semibold text-indigo-200">
                <span className="flex items-center gap-1"><BookOpen className="w-4 h-4" /> Next Recommended Step:</span>
                <button
                  onClick={() => triggerToast("Directing to active study sessions! Practice concepts now.")}
                  className="px-2.5 py-1 bg-white text-indigo-950 rounded-lg text-[9px] font-extrabold hover:bg-slate-50 flex items-center gap-0.5 cursor-pointer"
                >
                  Start Sessions <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

          </div>

        </div>
      )}

      {activeSubView === "subjects" && (
        <div className="space-y-8 animate-fade-in" id="subject-wise-progress-subview">
          
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            
            {/* SUBJECT CARDS LIST */}
            <div className="xl:col-span-2 space-y-4">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono pl-1 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-indigo-500" />
                Subject-Wise Completion Matrices
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {subjectStats.map((item, index) => (
                  <div key={index} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-3xs space-y-4 transition-all hover:border-indigo-100">
                    <div className="flex items-start justify-between border-b border-slate-50 pb-2.5">
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Study Category</span>
                        <h4 className="text-xs font-bold text-slate-800">{item.subject}</h4>
                      </div>
                      <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-600 rounded-full text-[9px] font-black">
                        {item.plansCount} ROADMAP{item.plansCount !== 1 && "S"}
                      </span>
                    </div>

                    <div className="space-y-3 text-[11px] font-medium text-slate-500">
                      
                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between items-center">
                          <span>Syllabus Progress</span>
                          <span className="font-bold text-slate-800 font-mono">{item.averageProgress}%</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
                            style={{ width: `${item.averageProgress}%` }}
                          />
                        </div>
                      </div>

                      {/* Task Stats */}
                      <div className="flex justify-between items-center pt-1 text-[11px]">
                        <span>Task Completion Rate:</span>
                        <span className="font-bold text-slate-800 font-mono">
                          {item.completedTasks}/{item.tasksCount} ({item.taskCompletionRate}%)
                        </span>
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SYLLABUS DISPERSAL CHART */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-indigo-500" />
                  Syllabus Progress Comparison
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Comparative subject completion rate %</p>
              </div>

              <div className="h-60">
                {subjectStats.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-400 text-xs font-normal">
                    Generate custom curriculum roadmaps to compare syllabus profiles!
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectStats} layout="vertical" margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <XAxis type="number" stroke="#cbd5e1" fontSize={10} tickLine={false} domain={[0, 100]} />
                      <YAxis dataKey="subject" type="category" stroke="#cbd5e1" fontSize={10} tickLine={false} width={80} />
                      <Tooltip />
                      <Bar dataKey="averageProgress" fill="#6366f1" radius={[0, 4, 4, 0]} name="Avg Progress" barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="bg-indigo-50/50 border border-indigo-100/30 p-3.5 rounded-xl text-[11px] text-indigo-950 font-medium">
                <strong>Subject Mastery Rule:</strong> Balancing effort across subjects prevents memory leakage. Prioritize the subjects sitting below 50% progress to maintain a uniform curriculum footprint.
              </div>
            </div>

          </div>

        </div>
      )}

      {activeSubView === "quizzes" && (
        <div className="space-y-8 animate-fade-in" id="quiz-performance-subview">
          
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            
            {/* RETENTION ACCURACY GRADIENT CHART (COL 2) */}
            <div className="xl:col-span-2 bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-indigo-500" />
                  Quiz Recall Accuracy Gradient
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Percentage correctness scores over consecutive evaluations</p>
              </div>

              <div className="h-72">
                {weeklyData.filter(d => d.avgScore > 0).length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs font-normal gap-2">
                    <Trophy className="w-8 h-8 text-slate-300 animate-pulse" />
                    <span>No quiz scores recorded in active logs. Generate quizzes to test accuracy!</span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weeklyData.filter(d => d.avgScore > 0)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="dayLabel" stroke="#cbd5e1" fontSize={10} tickLine={false} />
                      <YAxis stroke="#cbd5e1" fontSize={10} tickLine={false} domain={[0, 100]} />
                      <Tooltip />
                      <Line 
                        type="monotone" 
                        dataKey="avgScore" 
                        stroke="#6366f1" 
                        strokeWidth={3.5} 
                        dot={{ fill: '#6366f1', strokeWidth: 2 }} 
                        name="Average Score"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* CORRECT VS WRONG SPLIT PIE (COL 1) */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                  Correct vs. Error Ratio
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Cumulative correct retrieval percentage</p>
              </div>

              <div className="h-56 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                
                {/* Center metric */}
                <div className="absolute text-center">
                  <span className="text-2xl font-black text-slate-900 font-mono">{averageQuizScore || 75}%</span>
                  <span className="text-[8px] font-bold text-slate-450 uppercase block tracking-widest">Accuracy</span>
                </div>
              </div>

              {/* Legend mapping */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span> Correct Retrieval:</span>
                  <span className="font-bold text-slate-800 font-mono">{averageQuizScore || 75}%</span>
                </div>
                <div className="flex justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-300"></span> Remedial Queue:</span>
                  <span className="font-bold text-slate-800 font-mono">{100 - (averageQuizScore || 75)}%</span>
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* FOOTER ACTION CARD: RESTORE & BACKUPS */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-8 space-y-1">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest font-mono">Data Sovereignty & Local Backups</h4>
          <p className="text-xs text-slate-450 leading-relaxed font-semibold">
            Your study sessions, scores, levels, and roadmaps are securely stored locally. Export backups to safeguard progress or sync with multiple devices.
          </p>
        </div>

        <div className="md:col-span-4 flex justify-end gap-2 shrink-0">
          <button
            onClick={onExportData}
            className="py-2.5 px-4 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON Data
          </button>
          <button
            onClick={() => setShowImportArea(!showImportArea)}
            className="py-2.5 px-4 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore Backup
          </button>
        </div>
      </div>

      {/* IMPORT EXPANSION AREA */}
      {showImportArea && (
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs space-y-4 animate-fade-in" id="backup-import-frame">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">
            Input Backup Data
          </h4>
          <textarea
            placeholder="Paste your exported study buddy JSON profile string here..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="w-full h-24 px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-2xl text-xs font-mono outline-none focus:border-indigo-500 focus:bg-white"
          />
          {importError && (
            <p className="text-xs text-red-600 flex items-center gap-1 font-medium">
              <HelpCircle className="w-3.5 h-3.5" />
              {importError}
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleImport}
              className="py-2.5 px-5 bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-2xs"
            >
              Restore Study State
            </button>
            <button
              onClick={onClearAll}
              className="py-2.5 px-5 border border-red-200 hover:bg-red-50 text-xs font-bold text-red-600 rounded-xl cursor-pointer transition-colors"
            >
              Reset Local Database
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

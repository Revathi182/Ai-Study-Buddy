import React, { useState, useEffect } from "react";
import { StudyPlan, Milestone, StudyTask } from "../types";
import { 
  Plus, 
  Trash2, 
  CheckSquare, 
  Square, 
  Calendar as CalendarIcon, 
  BookOpen, 
  Clock, 
  Sparkles, 
  Check, 
  AlertCircle, 
  ArrowRight,
  ListTodo,
  TrendingUp,
  Sliders,
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Grid,
  Zap,
  RefreshCw,
  Layers,
  Sparkle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface StudyPlanBuilderProps {
  plans: StudyPlan[];
  activePlanId: string | null;
  onSelectPlan: (id: string) => void;
  onAddPlan: (plan: StudyPlan) => void;
  onUpdatePlan: (plan: StudyPlan) => void;
  onDeletePlan: (id: string) => void;
  onToggleTask: (planId: string, milestoneId: string, taskId: string) => void;
  onAddTask: (planId: string, milestoneId: string, taskTitle: string) => void;
}

export default function StudyPlanBuilder({
  plans,
  activePlanId,
  onSelectPlan,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onToggleTask,
  onAddTask,
}: StudyPlanBuilderProps) {
  // Plan Creation State
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [syllabus, setSyllabus] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [dailyHours, setDailyHours] = useState(2);
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(60);
  
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active view states within the selected plan
  const [activePlanTab, setActivePlanTab] = useState<"syllabus" | "schedule">("syllabus");
  const [scheduleView, setScheduleView] = useState<"daily" | "weekly" | "monthly">("daily");

  // Manual tasks per milestone
  const [newTasks, setNewTasks] = useState<{ [milestoneId: string]: string }>({});

  // Calendar dates state
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    return new Date(today.setDate(diff));
  });
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());

  // Popup overlay for a specific day in the monthly view
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);

  const activePlan = plans.find((p) => p.id === activePlanId) || null;

  // Helper: check if there are missed tasks in the past
  const getOverdueTasksCount = () => {
    if (!activePlan) return 0;
    const todayStr = new Date().toISOString().split("T")[0];
    let count = 0;
    activePlan.milestones.forEach((m) => {
      m.tasks.forEach((t) => {
        if (!t.completed && t.scheduledDate && t.scheduledDate < todayStr) {
          count++;
        }
      });
    });
    return count;
  };

  const overdueCount = getOverdueTasksCount();

  // Create customized AI Study Plan
  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !subject) {
      setError("Please specify both the plan title and primary subject of study.");
      return;
    }
    setError(null);
    setGenerating(true);

    const todayStr = new Date().toISOString().split("T")[0];

    try {
      const response = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subject,
          syllabus,
          targetDate: targetDate || "Flexible",
          dailyHours,
          difficulty,
          dailyGoal: dailyGoalMinutes,
          startDate: todayStr
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to generate study plan from AI server.");
      }

      const rawPlan = await response.json();
      
      // Enrich response with unique IDs
      const enrichedMilestones: Milestone[] = rawPlan.milestones.map((milestone: any, mIdx: number) => {
        const milestoneId = `milestone-${Date.now()}-${mIdx}`;
        return {
          id: milestoneId,
          title: milestone.title || `Milestone ${mIdx + 1}`,
          duration: milestone.duration || "Flexible",
          topics: milestone.topics || [],
          completed: false,
          tasks: (milestone.tasks || []).map((task: any, tIdx: number) => {
            // Safe fallback if scheduledDate is missing from AI
            let calculatedDate = task.scheduledDate;
            if (!calculatedDate) {
              const daysToAdd = mIdx * 3 + tIdx;
              const d = new Date();
              d.setDate(d.getDate() + daysToAdd);
              calculatedDate = d.toISOString().split("T")[0];
            }
            return {
              id: `task-${Date.now()}-${mIdx}-${tIdx}`,
              title: task.title || "Study lesson task",
              completed: false,
              scheduledDate: calculatedDate
            };
          }),
        };
      });

      const newPlan: StudyPlan = {
        id: `plan-${Date.now()}`,
        title: rawPlan.title || title,
        subject: rawPlan.subject || subject,
        targetDate: targetDate || "Flexible",
        dailyHours,
        currentProgress: 0,
        milestones: enrichedMilestones,
        createdAt: new Date().toISOString(),
      };

      onAddPlan(newPlan);
      onSelectPlan(newPlan.id);
      
      // Clear inputs
      setTitle("");
      setSubject("");
      setSyllabus("");
      setTargetDate("");
      setDailyHours(2);
      setDifficulty("Intermediate");
      setDailyGoalMinutes(60);
      setActivePlanTab("schedule");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred. Please verify your internet connection.");
    } finally {
      setGenerating(false);
    }
  };

  // Skip Day Auto-Regeneration (Rescheduling Engine)
  const handleRescheduleSkippedDays = () => {
    if (!activePlan) return;
    
    // 1. Gather all tasks in order
    const todayStr = new Date().toISOString().split("T")[0];
    
    // We group tasks into: completed (keep their dates), and incomplete (which need rescheduling)
    let incompleteTasks: { task: StudyTask; mId: string }[] = [];
    
    activePlan.milestones.forEach((m) => {
      m.tasks.forEach((t) => {
        if (!t.completed) {
          incompleteTasks.push({ task: t, mId: m.id });
        }
      });
    });

    if (incompleteTasks.length === 0) return;

    // We will distribute the remaining tasks starting from TODAY
    // To respect the available study hours and difficulty pacing:
    // Let's schedule a reasonable amount of tasks per day (e.g., if dailyHours is small, we schedule 1 task/day, else up to 3)
    const maxTasksPerDay = Math.max(1, Math.min(3, Math.floor(dailyHours)));
    
    let currentReschedDate = new Date();
    let tasksScheduledForDay = 0;

    const updatedMilestones = activePlan.milestones.map((milestone) => {
      const updatedTasks = milestone.tasks.map((task) => {
        if (task.completed) {
          return task; // keep original date
        }
        
        // Assign new date
        const dateString = currentReschedDate.toISOString().split("T")[0];
        const updatedTask = {
          ...task,
          scheduledDate: dateString
        };

        tasksScheduledForDay++;
        if (tasksScheduledForDay >= maxTasksPerDay) {
          // move to the next calendar day
          currentReschedDate.setDate(currentReschedDate.getDate() + 1);
          tasksScheduledForDay = 0;
        }

        return updatedTask;
      });

      return {
        ...milestone,
        tasks: updatedTasks
      };
    });

    // Notify user with elegant system notification and update
    const updatedPlan: StudyPlan = {
      ...activePlan,
      milestones: updatedMilestones
    };

    onUpdatePlan(updatedPlan);
    
    // Refresh display
    setSelectedDate(todayStr);
    
    // Show high-contrast toast notice
    const toast = document.createElement("div");
    toast.className = "fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-bold px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-indigo-500/25 animate-bounce";
    toast.innerHTML = `<svg class="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> AI Rescheduling Complete! Remaining tasks shifted starting from today.`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  };

  const handleAddNewTask = (milestoneId: string) => {
    const taskTitle = newTasks[milestoneId]?.trim();
    if (!taskTitle || !activePlan) return;

    onAddTask(activePlan.id, milestoneId, taskTitle);
    
    // Add default scheduled date as today
    const updatedMilestones = activePlan.milestones.map((m) => {
      if (m.id === milestoneId) {
        return {
          ...m,
          tasks: m.tasks.map((t) => {
            if (!t.scheduledDate) {
              return { ...t, scheduledDate: new Date().toISOString().split("T")[0] };
            }
            return t;
          })
        };
      }
      return m;
    });

    onUpdatePlan({
      ...activePlan,
      milestones: updatedMilestones
    });

    setNewTasks((prev) => ({ ...prev, [milestoneId]: "" }));
  };

  // Calendar Utility: get tasks for a specific date
  const getTasksForDate = (dateStr: string) => {
    if (!activePlan) return [];
    const matched: Array<{ task: StudyTask; milestoneId: string }> = [];
    activePlan.milestones.forEach((m) => {
      m.tasks.forEach((t) => {
        if (t.scheduledDate === dateStr) {
          matched.push({ task: t, milestoneId: m.id });
        }
      });
    });
    return matched;
  };

  // Calendar navigation helpers
  const shiftWeek = (direction: "prev" | "next") => {
    const newDate = new Date(currentWeekStart);
    newDate.setDate(newDate.getDate() + (direction === "next" ? 7 : -7));
    setCurrentWeekStart(newDate);
  };

  const shiftMonth = (direction: "prev" | "next") => {
    const newDate = new Date(currentMonthDate);
    newDate.setMonth(newDate.getMonth() + (direction === "next" ? 1 : -1));
    setCurrentMonthDate(newDate);
  };

  // Build list of week dates (Monday to Sunday)
  const getWeekDates = () => {
    const dates: Date[] = [];
    const start = new Date(currentWeekStart);
    for (let i = 0; i < 7; i++) {
      dates.push(new Date(start));
      start.setDate(start.getDate() + 1);
    }
    return dates;
  };

  // Build grid of month dates
  const getMonthDaysGrid = () => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    
    const firstDayIndex = new Date(year, month, 1).getDay(); // Sunday is 0, Monday is 1...
    // Adjust firstDayIndex to make Monday the first column (0: Mon, 1: Tue... 6: Sun)
    const adjustedFirstDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const grid: Array<{ date: Date | null; isCurrentMonth: boolean }> = [];
    
    // Preceding empty slots
    for (let i = 0; i < adjustedFirstDay; i++) {
      grid.push({ date: null, isCurrentMonth: false });
    }

    // Active month days
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push({ 
        date: new Date(year, month, d), 
        isCurrentMonth: true 
      });
    }

    return grid;
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in text-slate-800" id="study-planner-container">
      
      {/* LEFT COLUMN: Study configuration architect */}
      <div className="lg:col-span-4 space-y-6 text-left">
        
        {/* Create Plan Form Card */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <Sparkle className="w-5 h-5 text-indigo-600 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 tracking-tight">AI Schedule Architect</h2>
              <p className="text-[10px] text-slate-400">Generate personal learning calendar</p>
            </div>
          </div>
          
          <form onSubmit={handleCreatePlan} className="space-y-4">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                Plan Title
              </label>
              <input
                type="text"
                placeholder="e.g. Master Algorithms & Data Structures"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                disabled={generating}
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                Subjects / Core Areas
              </label>
              <input
                type="text"
                placeholder="e.g. Mathematics, Computer Science"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                disabled={generating}
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                Syllabus Topics / Study Outline
              </label>
              <textarea
                placeholder="Copy-paste syllabus chapters or key study topics to analyze..."
                value={syllabus}
                onChange={(e) => setSyllabus(e.target.value)}
                className="w-full h-20 px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none resize-none"
                disabled={generating}
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                  Target Exam Date
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                  disabled={generating}
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                  Study Hours / Day
                </label>
                <select
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                  disabled={generating}
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((hr) => (
                    <option key={hr} value={hr}>
                      {hr} {hr === 1 ? "hour" : "hours"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                  disabled={generating}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1 pl-1">
                  Daily Goal
                </label>
                <select
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl focus:bg-white focus:border-indigo-500 text-xs transition-all outline-none"
                  disabled={generating}
                >
                  <option value="30">30 mins</option>
                  <option value="60">60 mins</option>
                  <option value="90">90 mins</option>
                  <option value="120">120 mins</option>
                  <option value="180">180 mins</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-xl text-xs leading-normal">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-2.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:bg-indigo-300 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  AI Architecting Schedule...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Deploy AI Schedule
                </>
              )}
            </button>
          </form>
        </div>

        {/* Existing schedules list */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-slate-400" />
            Your Study Roadmaps ({plans.length})
          </h3>

          {plans.length === 0 ? (
            <p className="text-center py-6 text-slate-400 text-xs">
              No schedules constructed yet. Fill the architect form to begin!
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {plans.map((p) => {
                const isActive = p.id === activePlanId;
                return (
                  <div
                    key={p.id}
                    onClick={() => onSelectPlan(p.id)}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center justify-between group ${
                      isActive
                        ? "bg-indigo-50/40 border-indigo-100 shadow-2xs"
                        : "bg-slate-50 border-slate-100 hover:bg-slate-100/50"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className={`font-black text-xs truncate ${isActive ? "text-indigo-900" : "text-slate-800"}`}>
                        {p.title}
                      </p>
                      <span className="text-[10px] text-slate-400 font-bold font-mono block mt-0.5">
                        {p.subject} • {p.currentProgress}% Progress
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePlan(p.id);
                      }}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* RIGHT COLUMN: Active study plan calendar display views */}
      <div className="lg:col-span-8">
        {activePlan ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 text-left">
            
            {/* 1. Header and Progress Ring */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="space-y-1">
                <span className="text-[9px] font-extrabold bg-indigo-50 text-indigo-600 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  ACTIVE SYLLABUS SCHEDULER
                </span>
                <h1 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                  {activePlan.title}
                </h1>
                <p className="text-xs text-slate-400">
                  Subject Focus: <strong className="text-indigo-600">{activePlan.subject}</strong>
                </p>
              </div>

              {/* Progress visual indicator */}
              <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 p-3 rounded-2xl">
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="16" className="stroke-slate-200 fill-none" strokeWidth="3" />
                    <circle cx="18" cy="18" r="16" className="stroke-indigo-600 fill-none transition-all duration-300" strokeWidth="3"
                      strokeDasharray="100" strokeDashoffset={100 - activePlan.currentProgress} strokeLinecap="round" />
                  </svg>
                  <span className="absolute text-[10px] font-black font-mono text-slate-800">{activePlan.currentProgress}%</span>
                </div>
                <div className="text-left">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">PROGRESS</span>
                  <span className="text-xs font-black text-slate-800">Syllabus Completion</span>
                </div>
              </div>
            </div>

            {/* 2. Missed Day Alert Banner */}
            {overdueCount > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200/50 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex gap-2.5 items-start text-left">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-black text-amber-900">Missed Study Milestone Detected ({overdueCount} overdues)</h4>
                    <p className="text-[11px] text-amber-700 leading-normal">
                      We detected uncompleted tasks from previous days. AI can instantly regenerate and shift your remaining syllabus tasks forward.
                    </p>
                  </div>
                </div>
                
                <button
                  onClick={handleRescheduleSkippedDays}
                  className="py-1.5 px-4 bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 self-start sm:self-auto shadow-sm shrink-0"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Regenerate Schedule
                </button>
              </div>
            )}

            {/* 3. Navigation View Switcher (Syllabus Roadmap vs Calendars) */}
            <div className="flex border-b border-slate-100 pb-2 gap-2">
              <button
                onClick={() => setActivePlanTab("syllabus")}
                className={`py-2 px-4 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                  activePlanTab === "syllabus"
                    ? "bg-indigo-50 text-indigo-600"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <Layers className="w-4 h-4" />
                Syllabus Milestones
              </button>
              
              <button
                onClick={() => setActivePlanTab("schedule")}
                className={`py-2 px-4 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                  activePlanTab === "schedule"
                    ? "bg-indigo-50 text-indigo-600"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <CalendarIcon className="w-4 h-4" />
                Study Calendars & Planner
              </button>
            </div>

            {/* 4. TAB 1: SYLLABUS ROADMAP LIST */}
            {activePlanTab === "syllabus" && (
              <div className="space-y-6">
                <div className="space-y-5">
                  {activePlan.milestones.map((milestone, mIdx) => {
                    const compl = milestone.tasks.filter((t) => t.completed).length;
                    const tot = milestone.tasks.length;
                    const isMComplete = tot > 0 && compl === tot;

                    return (
                      <div
                        key={milestone.id}
                        className={`border rounded-2.5xl transition-all overflow-hidden ${
                          isMComplete ? "border-emerald-100 bg-emerald-50/5" : "border-slate-100"
                        }`}
                      >
                        {/* Milestone bar */}
                        <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="text-left">
                            <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              {isMComplete ? (
                                <Check className="w-4 h-4 text-emerald-600 stroke-[3px]" />
                              ) : (
                                <span className="text-[10px] text-indigo-600 font-mono font-black">M0{mIdx + 1}</span>
                              )}
                              {milestone.title}
                            </h4>
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              Phase Duration Target: <strong>{milestone.duration}</strong>
                            </span>
                          </div>
                          
                          <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-100 px-2.5 py-0.5 rounded-full font-mono">
                            {compl}/{tot} Tasks Completed
                          </span>
                        </div>

                        <div className="p-5 space-y-4">
                          {/* Syllabus topics tag pillbox */}
                          {milestone.topics.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {milestone.topics.map((t, tIdx) => (
                                <span key={tIdx} className="text-[9px] font-bold bg-indigo-50 border border-indigo-100/30 text-indigo-600 px-2.5 py-0.5 rounded-full">
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Interactive Checklist */}
                          <div className="space-y-2">
                            {milestone.tasks.map((task) => (
                              <div
                                key={task.id}
                                onClick={() => onToggleTask(activePlan.id, milestone.id, task.id)}
                                className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-white hover:bg-slate-50/50 cursor-pointer transition-all group"
                              >
                                <div className="flex items-center gap-3 min-w-0 text-left">
                                  <button className="text-slate-400 group-hover:text-indigo-600 shrink-0">
                                    {task.completed ? (
                                      <CheckSquare className="w-4.5 h-4.5 text-indigo-600" />
                                    ) : (
                                      <Square className="w-4.5 h-4.5 text-slate-300" />
                                    )}
                                  </button>
                                  <span className={`text-xs ${task.completed ? "line-through text-slate-400" : "font-medium text-slate-700"}`}>
                                    {task.title}
                                  </span>
                                </div>

                                {task.scheduledDate && (
                                  <span className="text-[9px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-lg shrink-0 font-mono">
                                    {task.scheduledDate}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Add manual custom task */}
                          <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                            <input
                              type="text"
                              placeholder="Add a custom study milestone task..."
                              value={newTasks[milestone.id] || ""}
                              onChange={(e) =>
                                setNewTasks((prev) => ({ ...prev, [milestone.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleAddNewTask(milestone.id);
                              }}
                              className="flex-1 px-3 py-1.5 bg-slate-50/50 border border-slate-150 rounded-lg text-xs outline-none"
                            />
                            <button
                              onClick={() => handleAddNewTask(milestone.id)}
                              className="py-1.5 px-3 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-slate-800 transition-colors shrink-0"
                            >
                              Add
                            </button>
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. TAB 2: STUDY CALENDARS & PLANNER (DAILY, WEEKLY, MONTHLY PLANNERS) */}
            {activePlanTab === "schedule" && (
              <div className="space-y-6">
                
                {/* Visual View Mode Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
                  <div className="text-left">
                    <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <CalendarIcon className="w-4.5 h-4.5 text-indigo-600" />
                      Dynamic Learning Calendar
                    </h3>
                    <p className="text-[10px] text-slate-400">Paced scheduling generated for your exams</p>
                  </div>

                  <div className="bg-slate-100/60 border border-slate-200/40 p-0.5 rounded-xl flex gap-1 self-start sm:self-auto">
                    {[
                      { id: "daily", label: "Daily Tasks" },
                      { id: "weekly", label: "Weekly View" },
                      { id: "monthly", label: "Monthly Planner" }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        onClick={() => setScheduleView(mode.id as any)}
                        className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide rounded-lg transition-all cursor-pointer ${
                          scheduleView === mode.id
                            ? "bg-white text-indigo-600 shadow-2xs border border-slate-150/50"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* VIEW A: DAILY TASKS CHECKLIST */}
                {scheduleView === "daily" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100">
                      <button
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() - 1);
                          setSelectedDate(d.toISOString().split("T")[0]);
                        }}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      
                      <div className="text-center">
                        <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-widest font-mono">SELECTED DATE</span>
                        <strong className="text-xs text-indigo-600 font-mono">{selectedDate}</strong>
                        {selectedDate === new Date().toISOString().split("T")[0] && (
                          <span className="ml-1 text-[9px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded">Today</span>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() + 1);
                          setSelectedDate(d.toISOString().split("T")[0]);
                        }}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Tasks listing */}
                    <div className="space-y-2.5">
                      {getTasksForDate(selectedDate).length === 0 ? (
                        <div className="py-8 text-center bg-slate-50/40 border border-dashed border-slate-200/50 rounded-2.5xl">
                          <Check className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                          <p className="text-xs font-bold text-slate-700">No study tasks scheduled for this day!</p>
                          <p className="text-[10px] text-slate-400 mt-1">Take a rest or inspect other calendar days.</p>
                        </div>
                      ) : (
                        getTasksForDate(selectedDate).map(({ task, milestoneId }) => (
                          <div
                            key={task.id}
                            onClick={() => onToggleTask(activePlan.id, milestoneId, task.id)}
                            className="flex items-center justify-between p-4 border border-slate-100 rounded-2xl bg-white hover:bg-slate-50/50 transition-all cursor-pointer group shadow-2xs"
                          >
                            <div className="flex items-center gap-3 text-left">
                              <button className="text-slate-400 group-hover:text-indigo-600 shrink-0">
                                {task.completed ? (
                                  <CheckSquare className="w-5 h-5 text-indigo-600" />
                                ) : (
                                  <Square className="w-5 h-5 text-slate-300" />
                                )}
                              </button>
                              <span className={`text-xs ${task.completed ? "line-through text-slate-400" : "font-semibold text-slate-700"}`}>
                                {task.title}
                              </span>
                            </div>

                            <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100/50 px-2 py-0.5 rounded-full font-mono uppercase">
                              Active Task
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* VIEW B: WEEKLY CALENDAR VIEW */}
                {scheduleView === "weekly" && (
                  <div className="space-y-4">
                    {/* Navigation Bar */}
                    <div className="flex items-center justify-between bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                      <button
                        onClick={() => shiftWeek("prev")}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors flex items-center gap-1 text-[10px] font-bold text-slate-500 pr-2"
                      >
                        <ChevronLeft className="w-4 h-4" /> Prev Week
                      </button>

                      <div className="text-center font-bold text-xs text-slate-700">
                        Week of <strong className="text-indigo-600 font-mono">{currentWeekStart.toISOString().split("T")[0]}</strong>
                      </div>

                      <button
                        onClick={() => shiftWeek("next")}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors flex items-center gap-1 text-[10px] font-bold text-slate-500 pl-2"
                      >
                        Next Week <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Columns grid for 7 week dates */}
                    <div className="grid grid-cols-1 md:grid-cols-7 gap-3.5">
                      {getWeekDates().map((wDate, idx) => {
                        const dateStr = wDate.toISOString().split("T")[0];
                        const dayTasks = getTasksForDate(dateStr);
                        const isToday = dateStr === new Date().toISOString().split("T")[0];

                        const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

                        return (
                          <div
                            key={idx}
                            className={`border rounded-2.5xl p-3 flex flex-col min-h-[170px] justify-between transition-all ${
                              isToday 
                                ? "border-indigo-500 bg-indigo-50/10 shadow-sm" 
                                : "border-slate-100 bg-slate-50/10"
                            }`}
                          >
                            <div className="space-y-2">
                              {/* Card title */}
                              <div className="flex items-center justify-between border-b border-slate-100/70 pb-1.5 text-left">
                                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block font-mono">
                                  {dayLabels[wDate.getDay()]}
                                </span>
                                <span className={`text-[11px] font-bold font-mono ${isToday ? "text-indigo-600 font-black" : "text-slate-500"}`}>
                                  {wDate.getDate()}
                                </span>
                              </div>

                              {/* Task check lines */}
                              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                                {dayTasks.length === 0 ? (
                                  <span className="text-[9px] text-slate-450 block italic py-4 text-center">Rest day</span>
                                ) : (
                                  dayTasks.map(({ task, milestoneId }) => (
                                    <div
                                      key={task.id}
                                      onClick={() => onToggleTask(activePlan.id, milestoneId, task.id)}
                                      className="flex items-start gap-1 text-left p-1 bg-white border border-slate-100 rounded-lg hover:border-indigo-100 cursor-pointer transition-all"
                                    >
                                      <span className="shrink-0 mt-0.5">
                                        {task.completed ? (
                                          <CheckSquare className="w-3 h-3 text-indigo-600" />
                                        ) : (
                                          <Square className="w-3 h-3 text-slate-300" />
                                        )}
                                      </span>
                                      <span className={`text-[9px] line-clamp-2 leading-tight ${
                                        task.completed ? "line-through text-slate-450" : "font-medium text-slate-700"
                                      }`}>
                                        {task.title}
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* VIEW C: MONTHLY PLANNER VIEW */}
                {scheduleView === "monthly" && (
                  <div className="space-y-4">
                    {/* Navigation */}
                    <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-100">
                      <button
                        onClick={() => shiftMonth("prev")}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <div className="text-center font-bold text-xs text-slate-800">
                        {monthNames[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}
                      </div>

                      <button
                        onClick={() => shiftMonth("next")}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Grid Layout (7 columns Mon to Sun) */}
                    <div className="grid grid-cols-7 gap-1.5 border border-slate-100 p-2.5 rounded-2.5xl bg-slate-50/50">
                      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, idx) => (
                        <div key={idx} className="text-center py-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                          {label}
                        </div>
                      ))}

                      {getMonthDaysGrid().map((cell, idx) => {
                        const cellDateStr = cell.date ? cell.date.toISOString().split("T")[0] : "";
                        const cellTasks = cell.date ? getTasksForDate(cellDateStr) : [];
                        const isToday = cellDateStr === new Date().toISOString().split("T")[0];

                        return (
                          <div
                            key={idx}
                            onClick={() => {
                              if (cell.date) {
                                setInspectedDate(cellDateStr);
                              }
                            }}
                            className={`min-h-[55px] p-1 bg-white border rounded-xl flex flex-col justify-between transition-all select-none relative ${
                              cell.date 
                                ? "cursor-pointer hover:border-indigo-300 hover:shadow-2xs active:scale-97" 
                                : "bg-transparent border-transparent pointer-events-none"
                            } ${isToday ? "border-indigo-600 bg-indigo-50/10" : "border-slate-100"}`}
                          >
                            {cell.date && (
                              <>
                                <span className={`text-[9px] font-bold font-mono self-start pl-1 ${
                                  isToday ? "text-indigo-600 font-black" : "text-slate-400"
                                }`}>
                                  {cell.date.getDate()}
                                </span>

                                {/* Mini tasks dots or counter */}
                                {cellTasks.length > 0 && (
                                  <div className="w-full text-right pr-0.5">
                                    <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[8px] font-extrabold bg-indigo-50 text-indigo-600 border border-indigo-100/50 rounded-md font-mono shrink-0">
                                      {cellTasks.length}t
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>
        ) : (
          /* NO SCHEDULER ACTIVE */
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-sm flex flex-col items-center justify-center space-y-4">
            <div className="p-4 bg-indigo-50 text-indigo-600 rounded-full animate-bounce">
              <CalendarIcon className="w-8 h-8 text-indigo-600" />
            </div>
            <div className="max-w-md space-y-2">
              <h2 className="text-base font-black text-slate-900">Personalized Learning Planner</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Unlock an automatically sequenced AI Study plan. Configure your target exam dates, syllabus outline, difficulty standard, and available learning hours to deploy a dynamically generated roadmap calendar.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50/50 px-4 py-1.5 rounded-full select-none">
              <span>Enter details on the left to begin</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        )}
      </div>

      {/* INSPECT MONTH DATE MODAL popup */}
      <AnimatePresence>
        {inspectedDate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInspectedDate(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />

            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl p-6 border border-slate-100 max-w-sm w-full relative z-10 shadow-lg text-left space-y-5"
            >
              <div className="space-y-1">
                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest font-mono block">
                  INSPECT PLANNER CELL
                </span>
                <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                  <CalendarIcon className="w-4.5 h-4.5 text-indigo-600" />
                  Tasks Scheduled for {inspectedDate}
                </h3>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {getTasksForDate(inspectedDate).length === 0 ? (
                  <p className="text-xs text-slate-450 py-4 text-center">No study milestones set for this date.</p>
                ) : (
                  getTasksForDate(inspectedDate).map(({ task, milestoneId }) => (
                    <div
                      key={task.id}
                      onClick={() => {
                        onToggleTask(activePlan!.id, milestoneId, task.id);
                      }}
                      className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-slate-50 hover:bg-slate-100/50 cursor-pointer transition-all text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span>
                          {task.completed ? (
                            <CheckSquare className="w-4.5 h-4.5 text-indigo-600" />
                          ) : (
                            <Square className="w-4.5 h-4.5 text-slate-300" />
                          )}
                        </span>
                        <span className={`text-xs ${task.completed ? "line-through text-slate-450" : "font-semibold text-slate-750"}`}>
                          {task.title}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                onClick={() => setInspectedDate(null)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-colors text-center"
              >
                Close Planner
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

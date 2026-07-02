/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { StudyPlan, StudySessionLog, StudyTask, Milestone } from "./types";
import StudyPlanBuilder from "./components/StudyPlanBuilder";
import ConceptExplainer from "./components/ConceptExplainer";
import QuizGenerator from "./components/QuizGenerator";
import ProgressTracker from "./components/ProgressTracker";
import AuthScreen from "./components/AuthScreen";
import UserProfilePanel from "./components/UserProfilePanel";
import Dashboard from "./components/Dashboard";
import AITutorChat from "./components/AITutorChat";
import DocumentAnalyzer from "./components/DocumentAnalyzer";
import FlashcardsManager from "./components/FlashcardsManager";
import GoalsManager from "./components/GoalsManager";
import VoiceAssistantHub from "./components/VoiceAssistantHub";
import NotificationHub from "./components/NotificationHub";
import Leaderboard from "./components/Leaderboard";
import AdminPanel from "./components/AdminPanel";
import { authService, UserProfile } from "./lib/authService";
import PricingPage from "./components/PricingPage";
import SponsorAd from "./components/SponsorAd";
import PremiumGate from "./components/PremiumGate";
import { premiumService } from "./lib/premiumService";
import { 
  GraduationCap, 
  BookOpen, 
  CheckSquare, 
  TrendingUp, 
  Sparkles,
  RefreshCw,
  Award,
  User as UserIcon,
  ShieldCheck,
  LayoutDashboard,
  MessageSquare,
  FileText,
  Layers,
  Target,
  Mic,
  Bell,
  Sun,
  Moon,
  Laptop,
  Trophy,
  Shield
} from "lucide-react";

// Prepopulated template study plan to avoid cold start
const defaultPlan: StudyPlan = {
  id: "plan-template",
  title: "Introduction to Artificial Intelligence",
  subject: "Computer Science",
  targetDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0], // 14 days from now
  dailyHours: 2,
  currentProgress: 25,
  milestones: [
    {
      id: "m1",
      title: "Foundations & History",
      duration: "3 Days",
      topics: ["Turing Test", "Search Algorithms", "Agent Environments"],
      completed: false,
      tasks: [
        { id: "t1", title: "Read Chapter 1 textbook notes", completed: true },
        { id: "t2", title: "Complete the DFS & BFS coding task", completed: false },
        { id: "t3", title: "Explain the Turing Test in simple language", completed: false }
      ]
    },
    {
      id: "m2",
      title: "Core Machine Learning",
      duration: "5 Days",
      topics: ["Supervised vs Unsupervised", "Regression", "Decision Trees"],
      completed: false,
      tasks: [
        { id: "t4", title: "Study classification vectors", completed: false },
        { id: "t5", title: "Create a mock dataset and fit regression", completed: false }
      ]
    }
  ],
  createdAt: new Date().toISOString()
};

const defaultLogs: StudySessionLog[] = [
  {
    id: "log-1",
    date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    minutesStudied: 45,
    tasksCompleted: 1,
    quizzesTaken: 1,
    averageScore: 80
  },
  {
    id: "log-2",
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    minutesStudied: 60,
    tasksCompleted: 2,
    quizzesTaken: 1,
    averageScore: 90
  },
  {
    id: "log-3",
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    minutesStudied: 90,
    tasksCompleted: 1,
    quizzesTaken: 2,
    averageScore: 75
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "plan" | "explain" | "quiz" | "chat" | "docs" | "progress" | "profile" | "flashcards" | "goals" | "voice" | "reminders" | "leaderboard" | "admin" | "premium">("dashboard");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [logs, setLogs] = useState<StudySessionLog[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");

  // Load theme and custom navigation on mount
  useEffect(() => {
    const storedTheme = localStorage.getItem("study_buddy_theme") as "light" | "dark" | "system" || "system";
    setTheme(storedTheme);

    const handleNav = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        setActiveTab(customEvent.detail);
      }
    };
    window.addEventListener("navigate_tab", handleNav);
    return () => window.removeEventListener("navigate_tab", handleNav);
  }, []);

  // Sync theme changes with DOM and media query listener
  useEffect(() => {
    const applyTheme = (t: "light" | "dark" | "system") => {
      const root = document.documentElement;
      if (t === "dark") {
        root.classList.add("dark");
      } else if (t === "light") {
        root.classList.remove("dark");
      } else {
        // System preference
        const matchesDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (matchesDark) {
          root.classList.add("dark");
        } else {
          root.classList.remove("dark");
        }
      }
    };

    applyTheme(theme);
    localStorage.setItem("study_buddy_theme", theme);

    if (theme === "system") {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const handleChange = (e: MediaQueryListEvent) => {
        const root = document.documentElement;
        if (e.matches) {
          root.classList.add("dark");
        } else {
          root.classList.remove("dark");
        }
      };
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
  }, [theme]);

  // Monitor Auth State and fetch isolated user data
  useEffect(() => {
    const unsubscribe = authService.onAuthStateChange(async (profile) => {
      setUser(profile);
      if (profile) {
        try {
          const data = await authService.getUserProgressData(profile.uid);
          setPlans(data.studyPlans.length > 0 ? data.studyPlans : [defaultPlan]);
          setLogs(data.sessionLogs.length > 0 ? data.sessionLogs : defaultLogs);
          
          const storedActiveId = localStorage.getItem(`study_buddy_active_id_${profile.uid}`);
          if (storedActiveId) {
            setActivePlanId(storedActiveId);
          } else if (data.studyPlans.length > 0) {
            setActivePlanId(data.studyPlans[0].id);
          } else {
            setActivePlanId("plan-template");
          }
        } catch (err) {
          console.error("Failed to load user progress data:", err);
          setPlans([defaultPlan]);
          setLogs(defaultLogs);
          setActivePlanId("plan-template");
        }
      } else {
        setPlans([]);
        setLogs([]);
        setActivePlanId(null);
      }
      setLoaded(true);
    });

    return () => unsubscribe();
  }, []);

  // Save isolated data whenever plans, logs or user state changes
  useEffect(() => {
    if (!loaded || !user) return;
    authService.saveUserProgressData(user.uid, {
      studyPlans: plans,
      explanations: [],
      quizzes: [],
      sessionLogs: logs
    });
  }, [plans, logs, loaded, user]);

  // Save active plan ID per user
  useEffect(() => {
    if (!loaded || !user) return;
    if (activePlanId) {
      localStorage.setItem(`study_buddy_active_id_${user.uid}`, activePlanId);
    } else {
      localStorage.removeItem(`study_buddy_active_id_${user.uid}`);
    }
  }, [activePlanId, loaded, user]);

  // Utility to get today's date formatted
  const getTodayDateString = () => {
    return new Date().toISOString().split("T")[0];
  };

  // Log study session actions
  const logStudyAction = (minutes: number, tasksInc: number, quizzesInc: number, quizScore?: number) => {
    const today = getTodayDateString();
    setLogs((prev) => {
      const existingLogIdx = prev.findIndex((l) => l.date === today);

      if (existingLogIdx >= 0) {
        const updatedLogs = [...prev];
        const log = updatedLogs[existingLogIdx];
        
        // Calculate new average score if quiz is submitted
        let newAvg = log.averageScore;
        if (quizScore !== undefined) {
          if (log.averageScore !== undefined && log.quizzesTaken > 0) {
            newAvg = Math.round((log.averageScore * log.quizzesTaken + quizScore) / (log.quizzesTaken + 1));
          } else {
            newAvg = quizScore;
          }
        }

        updatedLogs[existingLogIdx] = {
          ...log,
          minutesStudied: log.minutesStudied + minutes,
          tasksCompleted: log.tasksCompleted + tasksInc,
          quizzesTaken: log.quizzesTaken + quizzesInc,
          averageScore: newAvg
        };
        return updatedLogs;
      } else {
        // Create new log for today
        const newLog: StudySessionLog = {
          id: `log-${Date.now()}`,
          date: today,
          minutesStudied: minutes,
          tasksCompleted: tasksInc,
          quizzesTaken: quizzesInc,
          averageScore: quizScore
        };
        return [...prev, newLog];
      }
    });
  };

  // Plan actions
  const handleAddPlan = (newPlan: StudyPlan) => {
    setPlans((prev) => [newPlan, ...prev]);
  };

  const handleUpdatePlan = (updatedPlan: StudyPlan) => {
    setPlans((prev) => prev.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)));
  };

  const handleDeletePlan = (id: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== id));
    if (activePlanId === id) {
      setActivePlanId(null);
    }
  };

  const handleSelectPlan = (id: string) => {
    setActivePlanId(id);
  };

  const handleToggleTask = (planId: string, milestoneId: string, taskId: string) => {
    setPlans((prev) =>
      prev.map((plan) => {
        if (plan.id !== planId) return plan;

        let taskToggledToComplete = false;
        const updatedMilestones = plan.milestones.map((milestone) => {
          if (milestone.id !== milestoneId) return milestone;

          const updatedTasks = milestone.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const nextCompleted = !task.completed;
            taskToggledToComplete = nextCompleted;
            return { ...task, completed: nextCompleted };
          });

          return { ...milestone, tasks: updatedTasks };
        });

        // Recalculate progress percentage
        let totalTasks = 0;
        let completedTasks = 0;
        updatedMilestones.forEach((m) => {
          m.tasks.forEach((t) => {
            totalTasks++;
            if (t.completed) completedTasks++;
          });
        });

        const currentProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        // Log task milestone to progress metrics
        if (taskToggledToComplete) {
          logStudyAction(0, 1, 0); // 1 task complete, 0 mins (minutes are logged from study sessions)
        } else {
          logStudyAction(0, -1, 0); // decrement completed tasks
        }

        return { ...plan, milestones: updatedMilestones, currentProgress };
      })
    );
  };

  const handleAddTask = (planId: string, milestoneId: string, taskTitle: string) => {
    setPlans((prev) =>
      prev.map((plan) => {
        if (plan.id !== planId) return plan;

        const updatedMilestones = plan.milestones.map((milestone) => {
          if (milestone.id !== milestoneId) return milestone;

          const newTask: StudyTask = {
            id: `task-${Date.now()}`,
            title: taskTitle,
            completed: false,
          };

          return { ...milestone, tasks: [...milestone.tasks, newTask] };
        });

        // Recalculate progress percentage
        let totalTasks = 0;
        let completedTasks = 0;
        updatedMilestones.forEach((m) => {
          m.tasks.forEach((t) => {
            totalTasks++;
            if (t.completed) completedTasks++;
          });
        });

        const currentProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        return { ...plan, milestones: updatedMilestones, currentProgress };
      })
    );
  };

  // Log concept explainer screen research minutes
  const handleLogStudyTime = (minutes: number) => {
    logStudyAction(minutes, 0, 0);
  };

  // Log quiz accuracy
  const handleLogQuizScore = (score: number) => {
    logStudyAction(0, 0, 1, score);
  };

  // Backups / Portability
  const handleImportData = (jsonData: string) => {
    try {
      const data = JSON.parse(jsonData);
      if (data.plans && data.logs) {
        setPlans(data.plans);
        setLogs(data.logs);
        if (data.plans.length > 0) {
          setActivePlanId(data.plans[0].id);
        }
      } else {
        throw new Error("Missing correct fields in backup JSON object");
      }
    } catch (e) {
      throw new Error("Invalid format. Please check your backup JSON input.");
    }
  };

  const handleExportData = () => {
    const dataStr = JSON.stringify({ plans, logs }, null, 2);
    const dataUri = "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

    const exportFileDefaultName = `ai-study-buddy-profile-${getTodayDateString()}.json`;

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", exportFileDefaultName);
    linkElement.click();
  };

  const handleClearAll = () => {
    if (confirm("Are you sure you want to completely wipe your study buddy profile? This cannot be undone.")) {
      setPlans([]);
      setLogs([]);
      setActivePlanId(null);
      localStorage.clear();
    }
  };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <svg className="animate-spin h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Aligning study workspace...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthSuccess={(profile) => setUser(profile)} />;
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-slate-900 flex flex-col antialiased font-sans">
      {/* Upper Navigation Header - Styled as Clean Minimalism Backdrop */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-8 py-4.5 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center justify-between w-full sm:w-auto gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl shadow-sm flex items-center justify-center text-white font-bold text-lg select-none">
              B
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-1.5">
                StudyBuddy
                <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full">Pro</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Cognitive Learning Assistant</p>
            </div>
          </div>

          {/* User Status Bar & Theme Selector */}
          <div className="flex items-center gap-3">
            {/* Quick Theme Selector */}
            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-full border border-slate-200" id="header-theme-selector">
              <button
                onClick={() => setTheme("light")}
                title="Light Theme"
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  theme === "light" 
                    ? "bg-white text-indigo-600 shadow-xs" 
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setTheme("dark")}
                title="Dark Theme"
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  theme === "dark" 
                    ? "bg-slate-800 text-indigo-400 shadow-xs" 
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setTheme("system")}
                title="Automatic System Theme"
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  theme === "system" 
                    ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400" 
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Laptop className="w-3.5 h-3.5" />
              </button>
            </div>

            <button 
              onClick={() => setActiveTab("profile")}
              className="flex items-center gap-2.5 bg-slate-50 border border-slate-100 hover:border-indigo-100 px-3 py-1.5 rounded-full cursor-pointer transition-all text-left shadow-2xs"
            >
              <img 
                src={user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`} 
                alt="Avatar" 
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full bg-indigo-50" 
              />
              <div className="hidden sm:block">
                <span className="text-[10px] font-bold text-slate-800 block leading-tight">{user.displayName}</span>
                <span className="text-[9px] font-bold text-indigo-600 block leading-tight font-mono">LVL {user.level} • {user.xp} XP</span>
              </div>
            </button>
          </div>
        </div>

        {/* Tab Controls - Clean Minimalism pills */}
        <nav className="flex items-center flex-wrap gap-1 bg-slate-100/50 p-1 rounded-xl border border-slate-200/40 max-w-full overflow-x-auto scrollbar-none">
          {[
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "plan", label: "Study Plans", icon: CheckSquare },
            { id: "explain", label: "Concept Explainer", icon: BookOpen },
            { id: "chat", label: "AI Tutor Chat", icon: MessageSquare },
            { id: "voice", label: "Voice Hub", icon: Mic },
            { id: "reminders", label: "Reminders & Alerts", icon: Bell },
            { id: "docs", label: "Doc Analyzer", icon: FileText },
            { id: "flashcards", label: "Active Flashcards", icon: Layers },
            { id: "quiz", label: "Generated Quizzes", icon: GraduationCap },
            { id: "goals", label: "Goals & Exams", icon: Target },
            { id: "progress", label: "Dashboard Progress", icon: TrendingUp },
            { id: "leaderboard", label: "Arena & XP", icon: Trophy },
            { id: "premium", label: "Lifetime Premium", icon: Sparkles },
            { id: "profile", label: "Profile", icon: UserIcon },
            { id: "admin", label: "Admin Panel", icon: Shield },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isPremiumTab = tab.id === "premium";
            const isUserPremium = premiumService.isPremium(user);
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2 px-3.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? isPremiumTab 
                      ? "bg-amber-600 text-white shadow-sm border border-amber-700"
                      : "bg-white text-indigo-600 shadow-sm border border-slate-105"
                    : isPremiumTab
                      ? isUserPremium
                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                      : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isPremiumTab && !isActive && !isUserPremium ? "text-amber-500 fill-amber-300 animate-pulse" : ""}`} />
                <span className="hidden lg:inline">{isPremiumTab && isUserPremium ? "Premium Active" : tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace Frame */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-10 bg-[#FDFDFF]">
        {activeTab === "dashboard" && (
          <Dashboard
            user={user}
            plans={plans}
            logs={logs}
            activePlanId={activePlanId}
            onToggleTask={handleToggleTask}
            onLogStudyTime={handleLogStudyTime}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "plan" && (
          <StudyPlanBuilder
            plans={plans}
            activePlanId={activePlanId}
            onSelectPlan={handleSelectPlan}
            onAddPlan={handleAddPlan}
            onUpdatePlan={handleUpdatePlan}
            onDeletePlan={handleDeletePlan}
            onToggleTask={handleToggleTask}
            onAddTask={handleAddTask}
          />
        )}

        {activeTab === "explain" && (
          <ConceptExplainer onLogStudyTime={handleLogStudyTime} />
        )}

        {activeTab === "chat" && (
          <AITutorChat onLogStudyTime={handleLogStudyTime} />
        )}

        {activeTab === "docs" && (
          <PremiumGate 
            user={user} 
            featureName="AI Document Summarizer" 
            featureDescription="Upload PDFs, DOCX files, presentations, or images of handwritten notes. Get smart summaries, key takeaways, formulas, definitions, and active recall study plans instantly."
          >
            <DocumentAnalyzer onLogStudyTime={handleLogStudyTime} />
          </PremiumGate>
        )}

        {activeTab === "flashcards" && (
          <FlashcardsManager
            user={user}
            onLogStudyTime={handleLogStudyTime}
            onRewardXp={(xp) => {
              if (user) {
                const updatedXp = user.xp + xp;
                const newLevel = Math.max(user.level, Math.floor(updatedXp / 100) + 1);
                authService.updateProfile(user.uid, { xp: updatedXp, level: newLevel }).then((updated) => {
                  setUser(updated);
                });
              }
            }}
          />
        )}

        {activeTab === "quiz" && (
          <QuizGenerator onLogQuizScore={handleLogQuizScore} />
        )}

        {activeTab === "voice" && (
          <PremiumGate
            user={user}
            featureName="AI Voice Tutor"
            featureDescription="Have realistic interactive voice conversations, test your knowledge with oral mock quizzes, and practice spoken explanations with our advanced speech-to-text voice tutor."
          >
            <VoiceAssistantHub
              onLogStudyTime={handleLogStudyTime}
              onRewardXp={(xp) => {
                if (user) {
                  const updatedXp = user.xp + xp;
                  const newLevel = Math.max(user.level, Math.floor(updatedXp / 100) + 1);
                  authService.updateProfile(user.uid, { xp: updatedXp, level: newLevel }).then((updated) => {
                    setUser(updated);
                  });
                }
              }}
            />
          </PremiumGate>
        )}

        {activeTab === "reminders" && (
          <NotificationHub
            user={user}
            plans={plans}
            logs={logs}
            onLogStudyTime={handleLogStudyTime}
            onRewardXp={(xp) => {
              if (user) {
                const updatedXp = user.xp + xp;
                const newLevel = Math.max(user.level, Math.floor(updatedXp / 100) + 1);
                authService.updateProfile(user.uid, { xp: updatedXp, level: newLevel }).then((updated) => {
                  setUser(updated);
                });
              }
            }}
          />
        )}

        {activeTab === "goals" && (
          <GoalsManager
            user={user}
            plans={plans}
            logs={logs}
            onLogStudyTime={handleLogStudyTime}
          />
        )}

        {activeTab === "progress" && (
          <PremiumGate
            user={user}
            featureName="Advanced Analytics"
            featureDescription="Deep-dive into your cognitive metrics, track daily study hours, view weekly progress heatmaps, assess quiz accuracy matrices, and follow personalized learning curves."
          >
            <ProgressTracker
              user={user}
              plans={plans}
              logs={logs}
              onImportData={handleImportData}
              onExportData={handleExportData}
              onClearAll={handleClearAll}
            />
          </PremiumGate>
        )}

        {activeTab === "profile" && (
          <UserProfilePanel
            profile={user}
            onProfileUpdate={(updated) => setUser(updated)}
            onLogout={async () => {
              await authService.signOut();
              setUser(null);
              setActiveTab("dashboard");
            }}
            totalStudyHours={Math.round(logs.reduce((sum, curr) => sum + curr.minutesStudied, 0) / 60)}
            completedTasks={logs.reduce((sum, curr) => sum + curr.tasksCompleted, 0)}
            quizzesTaken={logs.reduce((sum, curr) => sum + curr.quizzesTaken, 0)}
            currentTheme={theme}
            onThemeChange={setTheme}
          />
        )}

        {activeTab === "leaderboard" && (
          <Leaderboard
            user={user}
            onRewardXp={(xp) => {
              if (user) {
                const updatedXp = user.xp + xp;
                const newLevel = Math.max(user.level, Math.floor(updatedXp / 100) + 1);
                authService.updateProfile(user.uid, { xp: updatedXp, level: newLevel }).then((updated) => {
                  setUser(updated);
                });
              }
            }}
          />
        )}

        {activeTab === "admin" && (
          <AdminPanel
            currentUser={user}
            onUpdateCurrentUser={(updated) => setUser(updated)}
          />
        )}

        {activeTab === "premium" && (
          <PricingPage
            user={user}
            onPremiumUnlocked={(updatedProfile) => setUser(updatedProfile)}
            onClose={() => setActiveTab("dashboard")}
          />
        )}

        {/* Render Sponsored Ad ONLY for free tier users */}
        {!premiumService.isPremium(user) && activeTab !== "premium" && (
          <SponsorAd onGoPremium={() => setActiveTab("premium")} />
        )}
      </main>

      {/* Footer copyright */}
      <footer className="w-full border-t border-slate-100 bg-white py-4 text-center text-[11px] text-slate-400">
        AI Study Buddy &copy; {new Date().getFullYear()} • Powered by Gemini 3.5 Flash
      </footer>
    </div>
  );
}

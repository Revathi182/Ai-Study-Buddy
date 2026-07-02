/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Bell, 
  BellOff, 
  Clock, 
  Calendar, 
  Target, 
  BookOpen, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Check, 
  AlertCircle, 
  Play, 
  Settings, 
  History, 
  Compass, 
  Activity,
  Award,
  TrendingUp,
  Sliders,
  ChevronRight,
  ShieldCheck,
  Send,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { UserProfile } from "../lib/authService";
import { StudyPlan, StudentGoal, Exam, StudySessionLog } from "../types";

interface NotificationHubProps {
  user: UserProfile;
  plans: StudyPlan[];
  logs: StudySessionLog[];
  onLogStudyTime?: (minutes: number) => void;
  onRewardXp?: (xp: number) => void;
}

interface ScheduledReminder {
  id: string;
  type: "study" | "revision" | "goal" | "exam" | "motivation";
  title: string;
  time: string; // HH:MM
  enabled: boolean;
  days: string[]; // e.g. ["Mon", "Wed", "Fri"] or ["Daily"]
}

interface NotificationHistoryLog {
  id: string;
  title: string;
  body: string;
  timestamp: string; // HH:MM:SS
  type: "study" | "revision" | "goal" | "exam" | "motivation";
  read: boolean;
}

export default function NotificationHub({
  user,
  plans,
  logs,
  onLogStudyTime,
  onRewardXp
}: NotificationHubProps) {
  // Permission states for HTML5 Notifications
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>("default");
  
  // Audio state
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Active sub-sections
  const [activeTab, setActiveTab] = useState<"center" | "schedule" | "motivation">("center");

  // Scheduled Reminders
  const [reminders, setReminders] = useState<ScheduledReminder[]>([]);
  
  // Notification Fired logs
  const [logsList, setLogsList] = useState<NotificationHistoryLog[]>([]);

  // Motivation state
  const [loadingMotivation, setLoadingMotivation] = useState(false);
  const [motivationLog, setMotivationLog] = useState<Array<{
    quote: string;
    author: string;
    encouragement: string;
    timestamp: string;
  }>>([]);
  const [activeMotivation, setActiveMotivation] = useState<{
    quote: string;
    author: string;
    encouragement: string;
  } | null>(null);

  // Custom add reminder state
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [reminderType, setReminderType] = useState<ScheduledReminder["type"]>("study");
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderTime, setReminderTime] = useState("09:00");
  const [selectedDays, setSelectedDays] = useState<string[]>(["Daily"]);

  // In-app Alert overlay (active toast)
  const [activeToast, setActiveToast] = useState<{
    title: string;
    body: string;
    type: ScheduledReminder["type"];
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Sync / Load Initial Reminders and Notification history
  useEffect(() => {
    if (!user) return;
    try {
      const storedReminders = localStorage.getItem(`study_buddy_reminders_${user.uid}`);
      if (storedReminders) {
        setReminders(JSON.parse(storedReminders));
      } else {
        // Prepopulate with outstanding elegant defaults
        const defaultReminders: ScheduledReminder[] = [
          {
            id: "rem-1",
            type: "motivation",
            title: "Morning Academic Motivation Push",
            time: "08:30",
            enabled: true,
            days: ["Daily"]
          },
          {
            id: "rem-2",
            type: "study",
            title: "Target Study Session Review Block",
            time: "16:00",
            enabled: true,
            days: ["Mon", "Tue", "Wed", "Thu", "Fri"]
          },
          {
            id: "rem-3",
            type: "revision",
            title: "Spaced Repetition Flashcard Audit",
            time: "18:30",
            enabled: true,
            days: ["Daily"]
          },
          {
            id: "rem-4",
            type: "exam",
            title: "Urgent Examination Countdown Warning",
            time: "10:00",
            enabled: true,
            days: ["Daily"]
          },
          {
            id: "rem-5",
            type: "goal",
            title: "Pending Learning Goals Health Check",
            time: "20:00",
            enabled: false,
            days: ["Mon", "Wed", "Fri"]
          }
        ];
        setReminders(defaultReminders);
        localStorage.setItem(`study_buddy_reminders_${user.uid}`, JSON.stringify(defaultReminders));
      }

      // Load fired notifications
      const storedLogs = localStorage.getItem(`study_buddy_notif_logs_${user.uid}`);
      if (storedLogs) {
        setLogsList(JSON.parse(storedLogs));
      } else {
        const initialLogs: NotificationHistoryLog[] = [
          {
            id: "log-1",
            title: "System Ready!",
            body: "AIS Study Buddy Notification and Reminder Engine is fully initialized.",
            timestamp: new Date(Date.now() - 3600000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: "study",
            read: true
          }
        ];
        setLogsList(initialLogs);
        localStorage.setItem(`study_buddy_notif_logs_${user.uid}`, JSON.stringify(initialLogs));
      }

      // Load motivation history
      const storedMotivations = localStorage.getItem(`study_buddy_motivations_${user.uid}`);
      if (storedMotivations) {
        const list = JSON.parse(storedMotivations);
        setMotivationLog(list);
        if (list.length > 0) {
          setActiveMotivation(list[0]);
        }
      }
    } catch (e) {
      console.error("Failed to load notifications config", e);
    }

    // Sync notification permissions
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, [user]);

  // Save Reminders helper
  const saveReminders = (updated: ScheduledReminder[]) => {
    setReminders(updated);
    localStorage.setItem(`study_buddy_reminders_${user.uid}`, JSON.stringify(updated));
  };

  // Save logs helper
  const saveLogs = (updated: NotificationHistoryLog[]) => {
    setLogsList(updated);
    localStorage.setItem(`study_buddy_notif_logs_${user.uid}`, JSON.stringify(updated));
  };

  // Speech-to-text / Synthesis utility
  const speakNotification = (title: string, text: string) => {
    if (!voiceEnabled || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const cleanText = `${title}. ${text}`.replace(/[\*\#\_]/g, "").trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  // Play subtle ding sound
  const playPing = () => {
    try {
      if (!audioRef.current) {
        audioRef.current = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-120.wav");
      }
      audioRef.current.volume = 0.3;
      audioRef.current.play();
    } catch (err) {
      console.warn("Could not play notification sound effect:", err);
    }
  };

  // Request browser Notification permission
  const requestWebPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      alert("System HTML5 Desktop notifications are not supported in your browser.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    } catch (e) {
      console.error("Permission request failed", e);
    }
  };

  // Trigger HTML5 Notification or Fallback custom toast
  const fireNotification = (title: string, body: string, type: ScheduledReminder["type"]) => {
    playPing();
    
    // Set In-App Toast Alert UI
    setActiveToast({ title, body, type });
    speakNotification(title, body);

    // Write to history log
    const newLog: NotificationHistoryLog = {
      id: `log-${Date.now()}`,
      title,
      body,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      type,
      read: false
    };
    saveLogs([newLog, ...logsList]);

    // Reward small engagement XP
    if (onRewardXp) onRewardXp(5);

    // Try HTML5 browser notification if permission is granted
    if (notificationPermission === "granted" && typeof window !== "undefined" && "Notification" in window) {
      try {
        new Notification(title, {
          body,
          icon: "/favicon.ico",
          tag: `study-buddy-${type}`
        });
      } catch (err) {
        console.warn("HTML5 native notification blocked inside sandbox", err);
      }
    }
  };

  // INTERVAL TRACKER FOR REAL-TIME SIMULATION
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentHHMM = now.toTimeString().slice(0, 5); // "HH:MM"
      const dayIndex = now.getDay(); // 0 is Sun, 1 is Mon...
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const currentDayName = dayNames[dayIndex];

      reminders.forEach((rem) => {
        if (rem.enabled && rem.time === currentHHMM) {
          // Check if current day matches the target days
          const matchesDay = rem.days.includes("Daily") || rem.days.includes(currentDayName);
          
          if (matchesDay) {
            // Check if this notification already fired recently in logs to avoid spam
            const alreadyFired = logsList.some(
              (l) => l.title === rem.title && new Date().getMinutes() === now.getMinutes()
            );

            if (!alreadyFired) {
              triggerSpecificReminder(rem.type, rem.title);
            }
          }
        }
      });
    }, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, [reminders, logsList]);

  // GENERATE DYNAMIC REMINDER PHRASES / METRICS LOOKUPS
  const triggerSpecificReminder = async (type: ScheduledReminder["type"], titleOverride?: string) => {
    const title = titleOverride || `${type.charAt(0).toUpperCase() + type.slice(1)} Reminder`;
    
    switch (type) {
      case "study": {
        const primarySubject = user.subjects[0] || "Curriculum";
        const body = `Time to start your scheduled study session on "${primarySubject}"! Grab some water and tap in.`;
        fireNotification(title, body, "study");
        break;
      }

      case "revision": {
        // Scopes available active plans to recommend revision topic
        const hasPlans = plans.length > 0;
        const topic = hasPlans && plans[0].milestones[0] 
          ? `milestone "${plans[0].milestones[0].title}"` 
          : "active subject cards";
        const body = `Let's practice spaced repetition! Take 5 minutes to revise ${topic} to maximize memory retention.`;
        fireNotification(title, body, "revision");
        break;
      }

      case "goal": {
        // Look up goals
        let incompleteGoal = "";
        try {
          const storedGoalsStr = localStorage.getItem(`study_buddy_goals_${user.uid}`);
          if (storedGoalsStr) {
            const list: StudentGoal[] = JSON.parse(storedGoalsStr);
            const pending = list.find(g => !g.completed);
            if (pending) {
              incompleteGoal = pending.title;
            }
          }
        } catch {}

        const body = incompleteGoal 
          ? `You have a pending goal: "${incompleteGoal}". Let's chip away at it before the deadline!`
          : "Keep the momentum! Check your Goal dashboard to configure a new academic target.";
        
        fireNotification(title, body, "goal");
        break;
      }

      case "exam": {
        // Load exams
        let targetExam = null;
        try {
          const storedExamsStr = localStorage.getItem(`study_buddy_exams_${user.uid}`);
          if (storedExamsStr) {
            const list: Exam[] = JSON.parse(storedExamsStr);
            const upcoming = list.find(e => new Date(e.date).getTime() > Date.now());
            if (upcoming) {
              targetExam = upcoming;
            }
          }
        } catch {}

        const body = targetExam 
          ? `Exam Countdown: Your "${targetExam.title}" is scheduled for ${targetExam.date}. Prepare with a smart AI diagnostic mock session!`
          : "Great work staying ahead! No urgent exams scheduled. Keep logs clean and structured.";

        fireNotification(title, body, "exam");
        break;
      }

      case "motivation": {
        await generateMotivationalQuote();
        break;
      }
    }
  };

  // FETCH CUSTOM MOTIVATIONAL QUOTE VIA BACKEND
  const generateMotivationalQuote = async () => {
    setLoadingMotivation(true);
    try {
      const currentTaskTitle = plans.length > 0 ? plans[0].title : "";
      
      const res = await fetch("/api/motivation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjects: user.subjects,
          streak: user.streak,
          level: user.level,
          currentTaskTitle
        })
      });

      if (!res.ok) throw new Error("Backend could not synthesize quote.");

      const data = await res.json();
      
      const newQuote = {
        quote: data.quote,
        author: data.author,
        encouragement: data.encouragement,
        timestamp: new Date().toLocaleDateString()
      };

      // Add to list and set active
      const updatedList = [newQuote, ...motivationLog.slice(0, 19)]; // limit to 20
      setMotivationLog(updatedList);
      setActiveMotivation(newQuote);
      localStorage.setItem(`study_buddy_motivations_${user.uid}`, JSON.stringify(updatedList));

      // Dispatch alert notification
      fireNotification(
        "Motivational Quote of the Day",
        `"${data.quote}" — ${data.author}. ${data.encouragement}`,
        "motivation"
      );

    } catch (err: any) {
      // Fallback
      const fallbackQuote = {
        quote: "Success is not final, failure is not fatal: it is the courage to continue that counts.",
        author: "Winston Churchill",
        encouragement: "Stay steady with your studies today! You've maintained a great streak.",
        timestamp: new Date().toLocaleDateString()
      };
      const updatedList = [fallbackQuote, ...motivationLog];
      setMotivationLog(updatedList);
      setActiveMotivation(fallbackQuote);
      fireNotification("Motivational Inspiration Fired", `"${fallbackQuote.quote}" - ${fallbackQuote.author}`, "motivation");
    } finally {
      setLoadingMotivation(false);
    }
  };

  // Add customized reminder
  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;

    const newRem: ScheduledReminder = {
      id: `rem-${Date.now()}`,
      type: reminderType,
      title: reminderTitle.trim(),
      time: reminderTime,
      enabled: true,
      days: selectedDays
    };

    const updated = [newRem, ...reminders];
    saveReminders(updated);

    // Reset and hide form
    setReminderTitle("");
    setReminderTime("09:00");
    setShowAddReminder(false);
    
    fireNotification(
      "Reminder Scheduled",
      `Your scheduled alert "${newRem.title}" has been calibrated for ${newRem.time}.`,
      newRem.type
    );
  };

  const handleToggleReminder = (id: string) => {
    const updated = reminders.map((rem) => {
      if (rem.id === id) {
        const nextEnabled = !rem.enabled;
        return { ...rem, enabled: nextEnabled };
      }
      return rem;
    });
    saveReminders(updated);
  };

  const handleDeleteReminder = (id: string) => {
    const updated = reminders.filter((rem) => rem.id !== id);
    saveReminders(updated);
  };

  const clearFiredLogs = () => {
    saveLogs([]);
  };

  const handleDaySelectToggle = (day: string) => {
    if (day === "Daily") {
      setSelectedDays(["Daily"]);
      return;
    }

    let nextDays = selectedDays.filter(d => d !== "Daily");
    if (nextDays.includes(day)) {
      nextDays = nextDays.filter(d => d !== day);
      if (nextDays.length === 0) nextDays = ["Daily"];
    } else {
      nextDays.push(day);
    }
    setSelectedDays(nextDays);
  };

  return (
    <div id="notification-hub-wrapper" className="max-w-4xl mx-auto space-y-6">
      
      {/* Toast Alert overlay */}
      <AnimatePresence>
        {activeToast && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md p-4 bg-slate-900 border border-indigo-500/20 rounded-2xl shadow-xl text-left flex gap-3.5"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              activeToast.type === "motivation" ? "bg-amber-500/10 text-amber-400" :
              activeToast.type === "exam" ? "bg-rose-500/10 text-rose-400" :
              activeToast.type === "goal" ? "bg-emerald-500/10 text-emerald-400" :
              "bg-indigo-500/10 text-indigo-400"
            }`}>
              <Bell className="w-5 h-5 animate-bounce" />
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-indigo-400">
                  {activeToast.type === "motivation" ? "Inspirational push" : "Reminder Alert fired"}
                </span>
                <span className="text-[9px] text-slate-400">Just Now</span>
              </div>
              <h4 className="text-xs font-bold text-white leading-snug truncate">{activeToast.title}</h4>
              <p className="text-[11px] text-slate-300 leading-normal">{activeToast.body}</p>
            </div>

            <button
              onClick={() => setActiveToast(null)}
              className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg shrink-0 cursor-pointer self-start"
            >
              <Check className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white text-left relative overflow-hidden shadow-md">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-6 opacity-10 pointer-events-none">
          <Bell className="w-80 h-80 rotate-12 text-indigo-400" />
        </div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-indigo-500/30 text-indigo-300 font-extrabold font-mono tracking-widest px-2.5 py-1 rounded-full border border-indigo-500/20 uppercase">
                Active Smart Reminders
              </span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight font-sans">
              Notifications & Motivation Center
            </h2>
            <p className="text-xs text-indigo-200/80 max-w-xl leading-relaxed">
              Calibrate recurring triggers for active study logs, spaced repetition revision cycles, impending goal reminders, and custom daily motivational pushes.
            </p>
          </div>

          {/* Quick toggle settings */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                voiceEnabled
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                  : "bg-slate-800/40 border-slate-700 text-slate-400"
              }`}
              title={voiceEnabled ? "Voice notifications are active" : "Notifications are muted"}
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4 text-emerald-400 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{voiceEnabled ? "Speak Alerts" : "Mute Alerts"}</span>
            </button>
          </div>
        </div>

        {/* Browser Notification Permissions Check */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="text-[11px] text-indigo-200">
              Desktop Notifications state: 
              <strong className="font-extrabold ml-1 uppercase">
                {notificationPermission === "granted" ? "Granted (Active)" : 
                 notificationPermission === "denied" ? "Blocked in Browser" : "Needs Activation"}
              </strong>
            </span>
          </div>

          {notificationPermission !== "granted" && (
            <button
              onClick={requestWebPermission}
              className="py-1 px-3 bg-white hover:bg-slate-150 text-slate-900 hover:text-slate-950 font-bold text-[10px] rounded-lg transition-all cursor-pointer"
            >
              Request Desktop Alerts Permission
            </button>
          )}
        </div>
      </div>

      {/* Main Multi-grid Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Dynamic tabs / Navigation controls (4/12) */}
        <div className="lg:col-span-4 bg-white border border-slate-100 rounded-3xl p-5 shadow-xs space-y-5 text-left h-fit">
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold text-slate-950 flex items-center gap-1.5 uppercase tracking-wide">
              <Sliders className="w-4 h-4 text-indigo-600" />
              Interactive Console
            </h3>
            <p className="text-[10px] text-slate-400">Configure alarm triggers and trigger conceptual motivational feeds.</p>
          </div>

          {/* Nav Buttons */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => setActiveTab("center")}
              className={`w-full p-3.5 rounded-2xl flex items-center gap-3 border text-left transition-all cursor-pointer ${
                activeTab === "center"
                  ? "bg-indigo-50/50 border-indigo-200/50 shadow-3xs"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                activeTab === "center" ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-500 border-slate-100"
              }`}>
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-extrabold leading-none ${activeTab === "center" ? "text-indigo-950" : "text-slate-700"}`}>
                  Active Alert Center
                </h4>
                <p className="text-[9px] text-slate-400 mt-1">Simulate and test critical reminders.</p>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("schedule")}
              className={`w-full p-3.5 rounded-2xl flex items-center gap-3 border text-left transition-all cursor-pointer ${
                activeTab === "schedule"
                  ? "bg-indigo-50/50 border-indigo-200/50 shadow-3xs"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                activeTab === "schedule" ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-500 border-slate-100"
              }`}>
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-extrabold leading-none ${activeTab === "schedule" ? "text-indigo-950" : "text-slate-700"}`}>
                  Reminder Schedules
                </h4>
                <p className="text-[9px] text-slate-400 mt-1">Calibrate automatic reminder times.</p>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab("motivation");
                if (motivationLog.length === 0) {
                  generateMotivationalQuote();
                }
              }}
              className={`w-full p-3.5 rounded-2xl flex items-center gap-3 border text-left transition-all cursor-pointer ${
                activeTab === "motivation"
                  ? "bg-indigo-50/50 border-indigo-200/50 shadow-3xs"
                  : "bg-white border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                activeTab === "motivation" ? "bg-indigo-600 text-white border-indigo-600" : "bg-slate-50 text-slate-500 border-slate-100"
              }`}>
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className={`text-xs font-extrabold leading-none ${activeTab === "motivation" ? "text-indigo-950" : "text-slate-700"}`}>
                  Daily Motivation Deck
                </h4>
                <p className="text-[9px] text-slate-400 mt-1">Gemini academic pep-talk feed.</p>
              </div>
            </button>
          </div>

          {/* Quick simulator test zone */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <span className="text-[9px] font-extrabold font-mono text-slate-400 uppercase tracking-widest pl-0.5">Quick Simulations</span>
            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => triggerSpecificReminder("study")}
                className="py-2 px-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-150 text-slate-700 hover:text-indigo-950 rounded-xl text-[10px] font-bold text-left cursor-pointer transition-all flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  Study Session Reminder
                </span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </button>

              <button
                onClick={() => triggerSpecificReminder("revision")}
                className="py-2 px-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-150 text-slate-700 hover:text-indigo-950 rounded-xl text-[10px] font-bold text-left cursor-pointer transition-all flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                  Revision Reminder
                </span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </button>

              <button
                onClick={() => triggerSpecificReminder("goal")}
                className="py-2 px-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-150 text-slate-700 hover:text-indigo-950 rounded-xl text-[10px] font-bold text-left cursor-pointer transition-all flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Target className="w-3.5 h-3.5 text-indigo-500" />
                  Pending Goals Check
                </span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </button>

              <button
                onClick={() => triggerSpecificReminder("exam")}
                className="py-2 px-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-150 text-slate-700 hover:text-indigo-950 rounded-xl text-[10px] font-bold text-left cursor-pointer transition-all flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                  Exam Countdown Warning
                </span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </button>

              <button
                onClick={() => triggerSpecificReminder("motivation")}
                className="py-2 px-3 bg-slate-50 hover:bg-indigo-50/50 border border-slate-150 text-slate-700 hover:text-indigo-950 rounded-xl text-[10px] font-bold text-left cursor-pointer transition-all flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  Dynamic Motivation Push
                </span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Main Interactive Workspace Canvas (8/12) */}
        <div className="lg:col-span-8 flex flex-col bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-xs text-left">
          
          {/* Header */}
          <div className="bg-slate-50/80 border-b border-slate-100 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-black text-xs">
                {activeTab === "center" ? "🔔" : activeTab === "schedule" ? "⏰" : "✨"}
              </div>
              <div>
                <span className="text-xs font-extrabold text-slate-900 block leading-tight">
                  {activeTab === "center" ? "Fired Notifications Log" : 
                   activeTab === "schedule" ? "Reminder Configurations" : "Motivation Deck"}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5 font-mono uppercase tracking-wider">
                  Reminders Sync Status: <strong className="text-indigo-600 font-bold">Synchronized</strong>
                </span>
              </div>
            </div>

            {/* Clear logs button if viewing history */}
            {activeTab === "center" && logsList.length > 0 && (
              <button
                onClick={clearFiredLogs}
                className="text-[10px] font-bold text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear Logs
              </button>
            )}
          </div>

          {/* Interactive Core */}
          <div className="p-6 flex-1 min-h-[420px] bg-[#FDFDFF]">
            
            {/* VIEW 1: ACTIVE NOTIFICATION FIRED LOGS */}
            {activeTab === "center" && (
              <div className="space-y-4 animate-fade-in">
                {logsList.length === 0 ? (
                  <div className="py-20 text-center space-y-4 max-w-sm mx-auto">
                    <div className="w-12 h-12 bg-slate-50 text-slate-400 border border-slate-100 rounded-2xl flex items-center justify-center mx-auto">
                      <Bell className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Alert Logs Empty</h4>
                      <p className="text-xs text-slate-400 leading-normal mt-1">
                        Use the Quick Simulation panel on the left to fire mock alerts, or enable reminders on the Schedule tab to trigger alerts dynamically.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
                    <AnimatePresence initial={false}>
                      {logsList.map((log) => (
                        <motion.div
                          key={log.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 10 }}
                          className="p-4 bg-white border border-slate-100 hover:border-slate-200 rounded-2xl flex gap-3.5 relative overflow-hidden shadow-2xs text-left transition-all"
                        >
                          {/* Accent left bar */}
                          <div className={`absolute top-0 bottom-0 left-0 w-1 ${
                            log.type === "motivation" ? "bg-amber-400" :
                            log.type === "exam" ? "bg-rose-500" :
                            log.type === "goal" ? "bg-emerald-500" :
                            "bg-indigo-600"
                          }`} />

                          <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                            log.type === "motivation" ? "bg-amber-50 text-amber-500" :
                            log.type === "exam" ? "bg-rose-50 text-rose-500" :
                            log.type === "goal" ? "bg-emerald-50 text-emerald-500" :
                            "bg-indigo-50 text-indigo-600"
                          }`}>
                            {log.type === "motivation" ? <Sparkles className="w-4 h-4" /> :
                             log.type === "exam" ? <Calendar className="w-4 h-4" /> :
                             log.type === "goal" ? <Target className="w-4 h-4" /> :
                             <Clock className="w-4 h-4" />}
                          </div>

                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-bold font-mono uppercase tracking-wider text-slate-400">
                                {log.type === "motivation" ? "Daily Inspiration" : `${log.type} reminder`}
                              </span>
                              <span className="text-[9px] text-slate-400 font-mono font-bold flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-300" />
                                {log.timestamp}
                              </span>
                            </div>
                            <h4 className="text-xs font-black text-slate-800">{log.title}</h4>
                            <p className="text-[11px] text-slate-500 leading-relaxed pl-0.5">{log.body}</p>
                            
                            <button
                              onClick={() => speakNotification(log.title, log.body)}
                              className="pt-2 text-[9px] font-mono font-black text-indigo-600 hover:text-indigo-700 uppercase tracking-widest flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Volume2 className="w-3 h-3" />
                              Replay Audio Announcement
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: SCHEDULER & CREATOR */}
            {activeTab === "schedule" && (
              <div className="space-y-6 animate-fade-in text-left">
                
                {/* Expandable creator form */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-extrabold text-slate-950 uppercase tracking-wide">Calibrate Reminders</h3>
                    <p className="text-[10px] text-slate-400">Toggle or create automated study scheduler prompts.</p>
                  </div>

                  <button
                    onClick={() => setShowAddReminder(!showAddReminder)}
                    className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                  >
                    {showAddReminder ? "Hide Form" : "+ Create Custom"}
                  </button>
                </div>

                <AnimatePresence>
                  {showAddReminder && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handleCreateReminder}
                      className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-4 overflow-hidden"
                    >
                      <h4 className="text-[10px] font-bold text-slate-800 uppercase tracking-wider pl-0.5">Custom Alert Calibration</h4>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-0.5">Reminder Label</label>
                          <input
                            type="text"
                            placeholder="e.g. Code Review Alert"
                            value={reminderTitle}
                            onChange={(e) => setReminderTitle(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-0.5">Category Type</label>
                          <select
                            value={reminderType}
                            onChange={(e) => setReminderType(e.target.value as ScheduledReminder["type"])}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                          >
                            <option value="study">Study Session reminder</option>
                            <option value="revision">Active Revision check</option>
                            <option value="goal">Pending Goals push</option>
                            <option value="exam">Upcoming Exams warnings</option>
                            <option value="motivation">Motivation quotes</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-0.5">Trigger Alarm Time</label>
                          <input
                            type="time"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-indigo-500 font-mono"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-0.5">Selected Trigger Days</label>
                          <div className="flex flex-wrap gap-1">
                            {["Daily", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => {
                              const isSelected = selectedDays.includes(day);
                              return (
                                <button
                                  type="button"
                                  key={day}
                                  onClick={() => handleDaySelectToggle(day)}
                                  className={`py-1 px-1.5 rounded-md text-[9px] font-bold border transition-colors cursor-pointer ${
                                    isSelected 
                                      ? "bg-indigo-600 text-white border-indigo-600" 
                                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
                                  }`}
                                >
                                  {day}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-850 cursor-pointer shadow-3xs"
                      >
                        Calibrate Active Trigger
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Reminders layout lists */}
                <div className="grid grid-cols-1 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all ${
                        rem.enabled ? "bg-white border-slate-100 shadow-3xs" : "bg-slate-50/50 border-slate-100 opacity-60"
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {/* Status Light */}
                        <div className={`mt-1 w-2.5 h-2.5 rounded-full ${rem.enabled ? "bg-emerald-500 animate-pulse" : "bg-slate-300"}`} />
                        
                        <div className="space-y-0.5 text-left min-w-0">
                          <h4 className="text-xs font-black text-slate-800 leading-snug truncate">{rem.title}</h4>
                          <div className="flex items-center flex-wrap gap-2 text-[10px] text-slate-400 font-bold">
                            <span className="font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md">
                              {rem.time}
                            </span>
                            <span className="bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-md">
                              {rem.days.join(", ")}
                            </span>
                            <span className="capitalize font-mono">
                              {rem.type}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Switche and controls */}
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleToggleReminder(rem.id)}
                          className={`w-10 h-6.5 rounded-full p-0.5 transition-colors duration-250 cursor-pointer outline-none relative ${
                            rem.enabled ? "bg-emerald-500" : "bg-slate-200"
                          }`}
                        >
                          <div className={`w-5.5 h-5.5 rounded-full bg-white shadow-sm transition-all duration-250 ${
                            rem.enabled ? "translate-x-3.5" : "translate-x-0"
                          }`} />
                        </button>

                        <button
                          onClick={() => handleDeleteReminder(rem.id)}
                          className="p-1.5 text-slate-350 hover:text-rose-500 rounded-lg hover:bg-slate-50 cursor-pointer"
                          title="Delete Reminder Alert"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* VIEW 3: MOTIVATION DECK */}
            {activeTab === "motivation" && (
              <div className="space-y-5 animate-fade-in text-left">
                
                {activeMotivation ? (
                  <div className="space-y-6">
                    {/* Hero Quote display card */}
                    <div className="p-6 bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-3xl text-left relative overflow-hidden shadow-sm space-y-4">
                      <div className="absolute right-0 bottom-0 translate-x-4 translate-y-4 opacity-5 pointer-events-none">
                        <Sparkles className="w-48 h-48" />
                      </div>

                      <span className="text-[9px] font-bold font-mono tracking-widest text-indigo-300 uppercase block pl-0.5">
                        DAILY STUDY MOTIVATION
                      </span>

                      <div className="space-y-1">
                        <p className="text-sm md:text-base font-serif italic font-bold leading-relaxed text-indigo-100">
                          "{activeMotivation.quote}"
                        </p>
                        <span className="block text-right text-xs text-indigo-300 font-extrabold pr-2">
                          — {activeMotivation.author}
                        </span>
                      </div>

                      <div className="p-3.5 bg-white/10 border border-white/5 rounded-2xl text-[11px] font-semibold text-indigo-200 leading-relaxed">
                        {activeMotivation.encouragement}
                      </div>

                      <div className="flex justify-between items-center pt-2.5 border-t border-indigo-850">
                        <span className="text-[9px] font-mono font-bold text-indigo-300">CALIBRATED LOGS</span>
                        
                        <div className="flex gap-2">
                          <button
                            onClick={() => speakNotification(`Motivation Quote:`, `${activeMotivation.quote} Author: ${activeMotivation.author}. ${activeMotivation.encouragement}`)}
                            className="py-1 px-3 bg-white/15 hover:bg-white/25 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            Speak Quote
                          </button>

                          <button
                            onClick={generateMotivationalQuote}
                            disabled={loadingMotivation}
                            className="py-1 px-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 text-white rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                          >
                            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                            {loadingMotivation ? "Generating..." : "Generate New"}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* History logs block */}
                    {motivationLog.length > 1 && (
                      <div className="space-y-2.5 pt-1">
                        <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-widest pl-0.5 block">PAST INSPIRED PROMPTS</span>
                        <div className="grid grid-cols-1 gap-2 max-h-[160px] overflow-y-auto pr-1">
                          {motivationLog.slice(1).map((item, idx) => (
                            <button
                              key={idx}
                              onClick={() => setActiveMotivation(item)}
                              className="p-3 bg-slate-50 hover:bg-indigo-50/20 border border-slate-100 hover:border-indigo-150 rounded-xl text-left cursor-pointer transition-all flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-serif text-slate-700 italic font-bold truncate">"{item.quote}"</p>
                                <span className="text-[9px] text-slate-400 block font-mono mt-0.5">— {item.author} ({item.timestamp})</span>
                              </div>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-20 text-center space-y-3">
                    <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-indigo-600 font-mono tracking-widest uppercase font-extrabold animate-pulse">Consulting the study coach for inspiration...</p>
                  </div>
                )}

              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}

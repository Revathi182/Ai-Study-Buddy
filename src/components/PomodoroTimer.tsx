import React, { useState, useEffect, useRef } from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Timer, 
  Coffee, 
  BookOpen, 
  Check,
  ChevronRight,
  Sparkles,
  Zap,
  Flame
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PomodoroTimerProps {
  onLogStudyTime: (minutes: number) => void;
  dailyGoalMinutes: number;
  minutesToday: number;
}

export default function PomodoroTimer({ 
  onLogStudyTime, 
  dailyGoalMinutes, 
  minutesToday 
}: PomodoroTimerProps) {
  // Configurable states
  const [studyDuration, setStudyDuration] = useState<number>(25); // in minutes
  const [breakDuration, setBreakDuration] = useState<number>(5); // in minutes
  
  const [isStudyMode, setIsStudyMode] = useState<boolean>(true);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60); // in seconds
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = useState<number>(0);

  // Keep track of expected durations
  const activeDuration = isStudyMode ? studyDuration : breakDuration;

  // Sound Synthesizer using Web Audio API
  const playAlertSound = (isBreakComplete: boolean) => {
    if (isMuted) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      
      if (isBreakComplete) {
        // High-pitch pleasant energetic wake up beep for returning to study
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc1.type = "sine";
        osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc1.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15); // E5

        osc2.type = "sine";
        osc2.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
        osc2.frequency.setValueAtTime(783.99, ctx.currentTime + 0.15); // G5

        gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc1.start(ctx.currentTime);
        osc2.start(ctx.currentTime);
        osc1.stop(ctx.currentTime + 0.4);
        osc2.stop(ctx.currentTime + 0.4);
      } else {
        // Calming resonant bell for study complete
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gainNode = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(329.63, ctx.currentTime); // E4
        osc.frequency.exponentialRampToValueAtTime(164.81, ctx.currentTime + 1.2); // E3

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(800, ctx.currentTime);

        gainNode.gain.setValueAtTime(0.25, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 1.5);
      }
    } catch (e) {
      console.warn("Web Audio API sound synthesis failed or blocked:", e);
    }
  };

  // Synchronize time when study/break configuration changes
  useEffect(() => {
    if (!isRunning) {
      setTimeLeft(activeDuration * 60);
    }
  }, [studyDuration, breakDuration, isStudyMode]);

  // Handle countdown interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            // Timer Finished!
            setIsRunning(false);
            
            if (isStudyMode) {
              // Completed Study Session
              playAlertSound(false);
              onLogStudyTime(studyDuration);
              setCompletedSessions((c) => c + 1);
              
              // Automatically switch to break mode
              setIsStudyMode(false);
              setTimeLeft(breakDuration * 60);
              
              // Custom DOM Toast Notification for user delight
              showSuccessToast(`Fabulous focus! logged ${studyDuration} mins to your daily study progress.`);
            } else {
              // Completed Break Session
              playAlertSound(true);
              setIsStudyMode(true);
              setTimeLeft(studyDuration * 60);
              
              showSuccessToast("Break over! Time to dive back in.");
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (interval) {
      clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, isStudyMode, studyDuration, breakDuration]);

  // Format Helper
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Toast builder helper
  const showSuccessToast = (msg: string) => {
    const toast = document.createElement("div");
    toast.className = "fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-bold px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-2.5 border border-indigo-500/30 animate-fade-in";
    toast.innerHTML = `
      <div class="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg">
        <svg class="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" /></svg>
      </div>
      <span>${msg}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("opacity-0");
      setTimeout(() => toast.remove(), 400);
    }, 4000);
  };

  // Progress metrics calculation
  const totalSeconds = activeDuration * 60;
  const elapsedSeconds = totalSeconds - timeLeft;
  const progressPercentage = (elapsedSeconds / totalSeconds) * 100;

  // Reset function
  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(activeDuration * 60);
  };

  // Toggle mode manually
  const toggleMode = () => {
    setIsRunning(false);
    setIsStudyMode(!isStudyMode);
  };

  // Custom preset setters
  const applyDuration = (dur: number, type: "study" | "break") => {
    setIsRunning(false);
    if (type === "study") {
      setStudyDuration(dur);
      if (isStudyMode) setTimeLeft(dur * 60);
    } else {
      setBreakDuration(dur);
      if (!isStudyMode) setTimeLeft(dur * 60);
    }
  };

  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs text-slate-800 text-left space-y-5 relative overflow-hidden" id="pomodoro-timer-widget">
      {/* Background radial soft light for aesthetic design */}
      <div className={`absolute -right-16 -top-16 w-36 h-36 rounded-full blur-3xl opacity-15 pointer-events-none transition-all duration-700 ${
        isStudyMode ? "bg-indigo-500" : "bg-emerald-500"
      }`} />

      {/* Title & sound option */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-50">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-xl transition-colors ${
            isStudyMode ? "bg-indigo-50 text-indigo-600" : "bg-emerald-50 text-emerald-600"
          }`}>
            {isStudyMode ? <Timer className="w-4.5 h-4.5" /> : <Coffee className="w-4.5 h-4.5" />}
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest font-mono block">
              FOCUS COMPANION
            </span>
            <span className="text-xs font-black text-slate-800">
              {isStudyMode ? "Pomodoro Study" : "Rest & Recharge"}
            </span>
          </div>
        </div>

        <button 
          onClick={() => setIsMuted(!isMuted)}
          className="text-slate-400 hover:text-slate-700 p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
          title={isMuted ? "Unmute alerts" : "Mute alerts"}
        >
          {isMuted ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5" />}
        </button>
      </div>

      {/* Main visual ring and clock timer */}
      <div className="flex flex-col items-center justify-center py-4">
        <div className="relative w-40 h-40 flex items-center justify-center">
          {/* Radial progress ring */}
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="44"
              className="stroke-slate-100 fill-none"
              strokeWidth="5"
            />
            <circle
              cx="50"
              cy="50"
              r="44"
              className={`fill-none transition-all duration-300 ${
                isStudyMode ? "stroke-indigo-600" : "stroke-emerald-500"
              }`}
              strokeWidth="5"
              strokeDasharray={`${2 * Math.PI * 44}`}
              strokeDashoffset={`${2 * Math.PI * 44 * (1 - progressPercentage / 100)}`}
              strokeLinecap="round"
            />
          </svg>

          {/* Core clock read out */}
          <div className="absolute text-center flex flex-col items-center">
            <span className="text-3xl font-black text-slate-900 font-mono tracking-tighter leading-none">
              {formatTime(timeLeft)}
            </span>
            <span className={`text-[9px] font-extrabold uppercase mt-1 px-2 py-0.5 rounded-full ${
              isStudyMode ? "bg-indigo-50 text-indigo-700" : "bg-emerald-50 text-emerald-700"
            }`}>
              {isStudyMode ? "Study Phase" : "Break Phase"}
            </span>
          </div>
        </div>

        {/* Action button controls */}
        <div className="flex items-center gap-3 mt-5">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`py-2 px-5 text-xs font-bold rounded-full flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors ${
              isRunning 
                ? "bg-slate-800 text-white hover:bg-slate-700" 
                : isStudyMode 
                  ? "bg-indigo-600 text-white hover:bg-indigo-700" 
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Start
              </>
            )}
          </button>

          <button
            onClick={handleReset}
            className="p-2 bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
            title="Reset timer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={toggleMode}
            className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1 border border-indigo-100/30"
          >
            Switch to {isStudyMode ? "Break" : "Study"}
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Preset configurations selection */}
      <div className="space-y-3.5 border-t border-slate-50 pt-3">
        <div className="space-y-1.5">
          <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest pl-1 font-mono block">
            Study Interval Length
          </span>
          <div className="grid grid-cols-4 gap-1">
            {[15, 25, 45, 60].map((mins) => (
              <button
                key={mins}
                onClick={() => applyDuration(mins, "study")}
                className={`py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer border ${
                  studyDuration === mins && isStudyMode
                    ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-extrabold"
                    : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100/60"
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest pl-1 font-mono block">
            Break Interval Length
          </span>
          <div className="grid grid-cols-4 gap-1">
            {[3, 5, 10, 15].map((mins) => (
              <button
                key={mins}
                onClick={() => applyDuration(mins, "break")}
                className={`py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer border ${
                  breakDuration === mins && !isStudyMode
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-extrabold"
                    : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100/60"
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live tracking footer showing completed count */}
      {completedSessions > 0 && (
        <div className="flex items-center gap-2 p-2 px-3 bg-indigo-50/40 rounded-2xl border border-indigo-100/30">
          <Flame className="w-4 h-4 text-amber-500" />
          <span className="text-[10px] font-bold text-slate-600 leading-none">
            Completed <strong className="text-indigo-600 font-extrabold">{completedSessions}</strong> Pomodoro session(s) today!
          </span>
        </div>
      )}
    </div>
  );
}

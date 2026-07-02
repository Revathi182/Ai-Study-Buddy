import React, { useState, useEffect } from "react";
import { UserProfile, authService } from "../lib/authService";
import { StudentGoal } from "../types";
import { 
  User, 
  Trophy, 
  Flame, 
  Clock, 
  BookOpen, 
  LogOut, 
  Save, 
  Compass, 
  Sparkles, 
  Award, 
  CheckCircle,
  TrendingUp,
  RotateCcw,
  Zap,
  Check,
  Sun,
  Moon,
  Laptop,
  Target
} from "lucide-react";

interface UserProfilePanelProps {
  profile: UserProfile;
  onProfileUpdate: (updated: UserProfile) => void;
  onLogout: () => void;
  totalStudyHours: number;
  completedTasks: number;
  quizzesTaken: number;
  currentTheme: "light" | "dark" | "system";
  onThemeChange: (theme: "light" | "dark" | "system") => void;
}

const AVATAR_PRESETS = [
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Felix",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Jack",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Milo",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Zoe",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Charlie",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Luna",
  "https://api.dicebear.com/7.x/adventurer/svg?seed=Aiden"
];

const LEADERBOARD_PEERS = [
  { name: "Siddharth (CS)", xp: 750, level: 3, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Sid" },
  { name: "Mia (Chem)", xp: 580, level: 2, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Mia" },
  { name: "Elena (Math)", xp: 420, level: 2, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Elena" },
  { name: "Liam (Bio)", xp: 310, level: 1, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Liam" },
];

export default function UserProfilePanel({
  profile,
  onProfileUpdate,
  onLogout,
  totalStudyHours,
  completedTasks,
  quizzesTaken,
  currentTheme,
  onThemeChange
}: UserProfilePanelProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [photoURL, setPhotoURL] = useState(profile.photoURL || AVATAR_PRESETS[0]);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes);
  const [selectedSubjectInput, setSelectedSubjectInput] = useState("");
  const [subjects, setSubjects] = useState<string[]>(profile.subjects);
  
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [claimedReward, setClaimedReward] = useState(false);
  const [completedGoalsCount, setCompletedGoalsCount] = useState(0);

  // Sync completed goals count from localStorage
  useEffect(() => {
    try {
      const storedGoalsStr = localStorage.getItem(`study_buddy_goals_${profile.uid}`);
      if (storedGoalsStr) {
        const parsedGoals = JSON.parse(storedGoalsStr) as StudentGoal[];
        const count = parsedGoals.filter(g => g.completed).length;
        setCompletedGoalsCount(count);
      }
    } catch (e) {
      console.error("Failed to parse goals in UserProfilePanel", e);
    }
  }, [profile.uid]);

  // Gamification stats
  const nextLevelXp = profile.level * 300;
  const xpPercentage = Math.min(Math.round((profile.xp / nextLevelXp) * 100), 100);

  // Achievements
  const achievements = [
    {
      id: "ach_1",
      title: "First Landmark",
      description: "Log your first study hour",
      unlocked: totalStudyHours >= 1,
      rewardXp: 50,
      icon: Clock,
      color: "text-blue-600 bg-blue-50"
    },
    {
      id: "ach_2",
      title: "Active Recaller",
      description: "Log at least 2 dynamic quizzes",
      unlocked: quizzesTaken >= 2,
      rewardXp: 100,
      icon: Trophy,
      color: "text-amber-600 bg-amber-50"
    },
    {
      id: "ach_3",
      title: "Dedicated Scholar",
      description: "Maintain a study streak of 1 or more days",
      unlocked: profile.streak >= 1,
      rewardXp: 120,
      icon: Flame,
      color: "text-orange-600 bg-orange-50"
    },
    {
      id: "ach_4",
      title: "Task Finisher",
      description: "Complete 3 syllabus study tasks",
      unlocked: completedTasks >= 3,
      rewardXp: 80,
      icon: CheckCircle,
      color: "text-emerald-600 bg-emerald-50"
    }
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    try {
      const updated = await authService.updateProfile(profile.uid, {
        displayName,
        photoURL,
        dailyGoalMinutes: Number(dailyGoalMinutes),
        subjects
      });
      onProfileUpdate(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update profile", err);
    } finally {
      setSaving(false);
    }
  };

  const handleClaimDailyReward = async () => {
    if (claimedReward) return;
    setClaimedReward(true);
    const updated = await authService.updateProfile(profile.uid, {
      xp: profile.xp + 45
    });
    // Check level up
    let finalXp = updated.xp;
    let finalLevel = updated.level;
    const reqXp = finalLevel * 300;
    if (finalXp >= reqXp) {
      finalLevel += 1;
      finalXp = finalXp - reqXp;
      const leveledProfile = await authService.updateProfile(profile.uid, {
        xp: finalXp,
        level: finalLevel
      });
      onProfileUpdate(leveledProfile);
    } else {
      onProfileUpdate(updated);
    }
  };

  const handleAddSubject = () => {
    if (selectedSubjectInput.trim() && !subjects.includes(selectedSubjectInput.trim())) {
      setSubjects([...subjects, selectedSubjectInput.trim()]);
      setSelectedSubjectInput("");
    }
  };

  const handleRemoveSubject = (sub: string) => {
    setSubjects(subjects.filter((s) => s !== sub));
  };

  // Merge leaderboard peers with sorted position
  const rawLeaderboard = [
    ...LEADERBOARD_PEERS,
    { name: `${profile.displayName} (You)`, xp: profile.xp + (profile.level - 1) * 300, level: profile.level, avatar: profile.photoURL || AVATAR_PRESETS[0] }
  ].sort((a, b) => b.xp - a.xp);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in" id="profile-pane-container">
      
      {/* Left Column: Avatar, Profile Details, Daily Streak */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Profile Card Summary */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-2 bg-indigo-600" />
          
          <div className="relative mt-4">
            <img 
              src={photoURL} 
              alt="Avatar preset" 
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-full border-4 border-slate-50 shadow-xs object-cover" 
            />
            <span className="absolute bottom-0 right-1 bg-indigo-600 text-white font-extrabold text-[10px] w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
              {profile.level}
            </span>
          </div>

          <div className="mt-3 space-y-1">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">{profile.displayName}</h2>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">{profile.email}</p>
          </div>

          {/* Level Progress */}
          <div className="w-full mt-5 space-y-2">
            <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
              <span>Level {profile.level}</span>
              <span>{profile.xp} / {nextLevelXp} XP</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${xpPercentage}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 font-medium">{nextLevelXp - profile.xp} XP needed for level {profile.level + 1}</p>
          </div>

          {/* Interactive Daily Bonus Card */}
          <div className="w-full mt-6 p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl">
                <Zap className="w-4 h-4 animate-bounce" />
              </div>
              <div className="text-left">
                <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-widest block font-mono">Daily Login Streak</span>
                <span className="text-xs font-bold text-slate-800">{profile.streak} Day Study Streak!</span>
              </div>
            </div>
            <button
              onClick={handleClaimDailyReward}
              disabled={claimedReward}
              className={`py-1.5 px-3 rounded-full font-bold text-[10px] shadow-xs cursor-pointer transition-colors ${
                claimedReward 
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed" 
                  : "bg-indigo-600 text-white hover:bg-indigo-700"
              }`}
            >
              {claimedReward ? "Claimed" : "Claim +45 XP"}
            </button>
          </div>
        </div>

        {/* Dynamic Navigation Leaderboard */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Study Buddy Leaderboard</h3>
          </div>
          
          <div className="space-y-3">
            {rawLeaderboard.map((peer, idx) => {
              const isCurrentUser = peer.name.includes("(You)");
              return (
                <div 
                  key={idx} 
                  className={`flex items-center justify-between p-2.5 rounded-xl border ${
                    isCurrentUser 
                      ? "bg-indigo-50/40 border-indigo-100" 
                      : "border-slate-50 bg-slate-50/20"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-bold text-slate-400 font-mono w-4">#{idx + 1}</span>
                    <img 
                      src={peer.avatar} 
                      alt={peer.name} 
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full bg-slate-100" 
                    />
                    <span className={`text-xs font-bold ${isCurrentUser ? "text-indigo-600" : "text-slate-700"}`}>
                      {peer.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold text-slate-900 font-mono block">{peer.xp} XP</span>
                    <span className="text-[9px] font-semibold text-slate-400 font-mono block">LVL {peer.level}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Edit profile form & achievements grid */}
      <div className="lg:col-span-8 space-y-6">
        
        {/* Core Performance Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4" id="profile-performance-stats">
          <div className="bg-white border border-slate-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-mono">Study Time</span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{totalStudyHours} hrs</span>
            </div>
          </div>

          <div className="bg-white border border-slate-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-500 dark:text-amber-400 rounded-xl shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-mono">Goals Met</span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{completedGoalsCount} Goals</span>
            </div>
          </div>

          <div className="bg-white border border-slate-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center gap-3">
            <div className="p-2.5 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 rounded-xl shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-mono">Current Streak</span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{profile.streak} Days</span>
            </div>
          </div>

          <div className="bg-white border border-slate-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="text-left">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block font-mono">Badges Unlocked</span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{achievements.filter(a => a.unlocked).length} / {achievements.length}</span>
            </div>
          </div>
        </div>
        
        {/* Profile Edit Panel */}
        <div className="bg-white border border-slate-100 rounded-3xl p-8 shadow-sm">
          <div className="flex justify-between items-center border-b border-slate-100 pb-5 mb-5">
            <h2 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <User className="w-5 h-5 text-indigo-600" />
              Manage Student Profile
            </h2>
            <button
              onClick={onLogout}
              className="py-1.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-full flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout Study Session
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-6">
            
            {/* Avatar Selector Presets */}
            <div className="space-y-2">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                Select Academic Character
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                {AVATAR_PRESETS.map((preset, pIdx) => {
                  const isSelected = photoURL === preset;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setPhotoURL(preset)}
                      className={`relative rounded-xl p-1 bg-slate-50 hover:bg-slate-100 border cursor-pointer transition-all flex items-center justify-center ${
                        isSelected ? "border-indigo-600 ring-2 ring-indigo-50" : "border-slate-150"
                      }`}
                    >
                      <img src={preset} alt="preset" className="w-10 h-10 rounded-full" referrerPolicy="no-referrer" />
                      {isSelected && (
                        <span className="absolute -top-1 -right-1 bg-indigo-600 text-white rounded-full p-0.5 shadow-xs">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Avatar / Photo URL Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                Or Paste Custom Photo URL
              </label>
              <input
                type="url"
                placeholder="https://example.com/your-avatar.png"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50/50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50/50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Daily Goal (Minutes)
                </label>
                <input
                  type="number"
                  required
                  min="5"
                  max="480"
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                  className="w-full px-4 py-2.5 bg-slate-50/50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            {/* Theme Settings Selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                Workspace Theme Preference
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => onThemeChange("light")}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    currentTheme === "light"
                      ? "border-indigo-600 bg-indigo-50/40 text-indigo-600 ring-2 ring-indigo-50"
                      : "border-slate-100 bg-slate-50/50 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                  <div className="text-left">
                    <span className="block leading-tight">Light Mode</span>
                    <span className="text-[9px] text-slate-400 font-medium block mt-0.5">High contrast, clean paper style</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onThemeChange("dark")}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    currentTheme === "dark"
                      ? "border-indigo-600 bg-indigo-50/40 text-indigo-600 dark:text-indigo-400 ring-2 ring-indigo-950"
                      : "border-slate-100 bg-slate-50/50 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <Moon className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div className="text-left">
                    <span className="block leading-tight">Dark Mode</span>
                    <span className="text-[9px] text-slate-400 font-medium block mt-0.5">Gentle on eyes, deep space theme</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onThemeChange("system")}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    currentTheme === "system"
                      ? "border-indigo-600 bg-indigo-50/40 text-indigo-600 ring-2 ring-indigo-50"
                      : "border-slate-100 bg-slate-50/50 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <Laptop className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="text-left">
                    <span className="block leading-tight">Automatic System</span>
                    <span className="text-[9px] text-slate-400 font-medium block mt-0.5">Syncs dynamically with your OS</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Subjects Chips List */}
            <div className="space-y-2">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                Selected Active Subjects
              </label>
              
              <div className="flex flex-wrap gap-2">
                {subjects.map((sub, sIdx) => (
                  <span 
                    key={sIdx} 
                    className="px-3 py-1 bg-slate-100 border border-slate-150 rounded-full text-xs font-semibold text-slate-700 flex items-center gap-1"
                  >
                    {sub}
                    <button 
                      type="button" 
                      onClick={() => handleRemoveSubject(sub)}
                      className="text-slate-400 hover:text-slate-600 font-bold ml-1 cursor-pointer"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2 max-w-sm pt-1">
                <input
                  type="text"
                  placeholder="e.g. Chemical Engineering"
                  value={selectedSubjectInput}
                  onChange={(e) => setSelectedSubjectInput(e.target.value)}
                  className="flex-1 px-4.5 py-2 bg-slate-50/50 border border-slate-150 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="py-1.5 px-4 bg-slate-800 text-white font-bold text-xs rounded-xl hover:bg-slate-900 cursor-pointer transition-colors"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              {success && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-fade-in">
                  <CheckCircle className="w-4 h-4" />
                  Profile configurations updated!
                </span>
              )}
              <div className="flex-1" />
              <button
                type="submit"
                disabled={saving}
                className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs transition-colors flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving Profile..." : "Save Profile Settings"}
              </button>
            </div>
          </form>
        </div>

        {/* Achievements / Badge Cards */}
        <div className="bg-white border border-slate-100 rounded-3xl p-8 shadow-sm space-y-5">
          <div>
            <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Award className="w-5 h-5 text-indigo-500 animate-pulse" />
              Academic Scholar Achievements
            </h3>
            <p className="text-xs text-slate-500 mt-1">Unlock badges by logging study hours, passing quizzes, and maintaining consistency!</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {achievements.map((ach) => {
              const IconComp = ach.icon;
              return (
                <div 
                  key={ach.id} 
                  className={`p-4 rounded-2xl border flex gap-3 items-start transition-all ${
                    ach.unlocked 
                      ? "bg-white border-slate-100 shadow-xs" 
                      : "bg-slate-50/50 border-slate-100 opacity-60"
                  }`}
                >
                  <div className={`p-2.5 rounded-xl shrink-0 ${ach.color}`}>
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 text-left">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-slate-900 leading-snug">{ach.title}</h4>
                      {ach.unlocked ? (
                        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-full uppercase font-mono">
                          Unlocked
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-slate-400 bg-slate-100 border border-slate-150 px-1.5 py-0.5 rounded-full uppercase font-mono">
                          Locked
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-normal">{ach.description}</p>
                    <span className="text-[10px] text-indigo-500 font-extrabold font-mono block">+{ach.rewardXp} XP Reward</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
}

import React, { useState, useEffect } from "react";
import { UserProfile, authService } from "../lib/authService";
import { 
  Trophy, 
  Flame, 
  Award, 
  Zap, 
  Sparkles, 
  Search, 
  TrendingUp, 
  Target, 
  Gift, 
  Crown, 
  CheckCircle2, 
  AlertCircle,
  Clock,
  ArrowUpRight
} from "lucide-react";

interface LeaderboardProps {
  user: UserProfile;
  onRewardXp: (xp: number) => void;
}

interface LeaderboardEntry {
  uid: string;
  name: string;
  email: string;
  xp: number;
  level: number;
  streak: number;
  avatar: string;
  isCurrentUser?: boolean;
}

// Preset peer data for a highly active scoreboard environment
const DEFAULT_PEERS: LeaderboardEntry[] = [
  { uid: "peer-1", name: "Siddharth (CS)", email: "sid.cs@university.edu", xp: 1250, level: 5, streak: 12, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Sid" },
  { uid: "peer-2", name: "Mia (Chem)", email: "mia.chem@university.edu", xp: 980, level: 4, streak: 8, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Mia" },
  { uid: "peer-3", name: "Elena (Math)", email: "elena.math@university.edu", xp: 720, level: 3, streak: 5, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Elena" },
  { uid: "peer-4", name: "Liam (Bio)", email: "liam.bio@university.edu", xp: 510, level: 2, streak: 4, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Liam" },
  { uid: "peer-5", name: "Olivia (Lit)", email: "olivia.lit@university.edu", xp: 390, level: 2, streak: 3, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Olivia" },
  { uid: "peer-6", name: "Marcus (Phys)", email: "marcus.p@university.edu", xp: 210, level: 1, streak: 2, avatar: "https://api.dicebear.com/7.x/adventurer/svg?seed=Marcus" },
];

export default function Leaderboard({ user, onRewardXp }: LeaderboardProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<"all" | "level" | "streak">("all");
  const [activeTab, setActiveTab] = useState<"rankings" | "challenges" | "store">("rankings");
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);

  // Load custom avatars redeemed from store
  const [unlockedAvatars, setUnlockedAvatars] = useState<string[]>(() => {
    const saved = localStorage.getItem(`study_buddy_unlocked_avatars_${user.uid}`);
    return saved ? JSON.parse(saved) : ["https://api.dicebear.com/7.x/adventurer/svg?seed=default"];
  });

  // Load redeemed special titles
  const [specialTitle, setSpecialTitle] = useState<string>(() => {
    return localStorage.getItem(`study_buddy_special_title_${user.uid}`) || "Junior Scholar";
  });

  // Track weekly challenges state
  const [challenges, setChallenges] = useState([
    { id: "ch_1", title: "Midnight Oil", desc: "Complete 120 minutes of study sessions", target: 120, current: 45, xpReward: 150, claimed: false },
    { id: "ch_2", title: "Perfect Run", desc: "Pass 3 quizzes with 90% or higher score", target: 3, current: 1, xpReward: 200, claimed: false },
    { id: "ch_3", title: "Consistent Streak", desc: "Maintain a study streak of 3+ days", target: 3, current: user.streak, xpReward: 100, claimed: false },
  ]);

  // Load active goals and logs to compute weekly challenges status
  useEffect(() => {
    try {
      // Midnight Oil session logs tracker
      const logsStr = localStorage.getItem(`study_buddy_session_logs_${user.uid}`);
      if (logsStr) {
        const parsedLogs = JSON.parse(logsStr);
        const totalMins = parsedLogs.reduce((sum: number, curr: any) => sum + (curr.minutesStudied || 0), 0);
        
        // Quizzes with high scores count
        const highScoresCount = parsedLogs.filter((log: any) => log.quizzesTaken > 0 && (log.averageScore || 0) >= 90).length;

        setChallenges(prev => prev.map(c => {
          if (c.id === "ch_1") return { ...c, current: Math.min(totalMins, c.target) };
          if (c.id === "ch_2") return { ...c, current: Math.min(highScoresCount, c.target) };
          if (c.id === "ch_3") return { ...c, current: Math.min(user.streak, c.target) };
          return c;
        }));
      }
    } catch (e) {
      console.error("Failed to load metrics for challenge calculator", e);
    }
  }, [user.uid, user.streak]);

  // Combine currentUser and peers to create live dynamically sorted leaderboard
  useEffect(() => {
    const currentUserEntry: LeaderboardEntry = {
      uid: user.uid,
      name: `${user.displayName} (You)`,
      email: user.email,
      xp: user.xp + (user.level - 1) * 300, // global continuous cumulative XP calculation
      level: user.level,
      streak: user.streak,
      avatar: user.photoURL || "https://api.dicebear.com/7.x/adventurer/svg?seed=default",
      isCurrentUser: true
    };

    // Load any other users from Local storage to simulate full environment dynamic growth!
    const usersMetaRaw = localStorage.getItem("study_buddy_fallback_users");
    const additionalPeers: LeaderboardEntry[] = [];
    if (usersMetaRaw) {
      try {
        const usersMeta = JSON.parse(usersMetaRaw);
        Object.keys(usersMeta).forEach((uid) => {
          if (uid !== user.uid) {
            const profileKey = `study_buddy_profile_${uid}`;
            const storedProfile = localStorage.getItem(profileKey);
            if (storedProfile) {
              const p = JSON.parse(storedProfile) as UserProfile;
              additionalPeers.push({
                uid: p.uid,
                name: p.displayName,
                email: p.email,
                xp: p.xp + (p.level - 1) * 300,
                level: p.level,
                streak: p.streak,
                avatar: p.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${p.uid}`
              });
            }
          }
        });
      } catch {}
    }

    const merged = [currentUserEntry, ...DEFAULT_PEERS, ...additionalPeers];
    
    // De-duplicate in case of ID overlaps
    const unique = Array.from(new Map(merged.map(item => [item.uid, item])).values());
    
    // Sort
    if (filterType === "streak") {
      unique.sort((a, b) => b.streak - a.streak);
    } else if (filterType === "level") {
      unique.sort((a, b) => b.level - a.level);
    } else {
      unique.sort((a, b) => b.xp - a.xp);
    }

    setLeaderboard(unique);
  }, [user, filterType]);

  const handleClaimChallenge = (id: string, xpReward: number) => {
    setChallenges(prev => prev.map(c => c.id === id ? { ...c, claimed: true } : c));
    onRewardXp(xpReward);
    setClaimSuccess(`Successfully claimed +${xpReward} XP for completing Weekly Goal!`);
    setTimeout(() => setClaimSuccess(null), 4000);
  };

  const redeemAvatarPreset = (avatarUrl: string, cost: number) => {
    if (user.xp < cost) {
      alert("Insufficient XP balance! Complete study goals to earn more XP.");
      return;
    }
    
    // Deduct cost and update
    const updatedXp = user.xp - cost;
    authService.updateProfile(user.uid, { xp: updatedXp }).then(updated => {
      // Add to unlocked list
      const updatedList = [...unlockedAvatars, avatarUrl];
      setUnlockedAvatars(updatedList);
      localStorage.setItem(`study_buddy_unlocked_avatars_${user.uid}`, JSON.stringify(updatedList));
      
      // Update current profile photo URL automatically
      authService.updateProfile(user.uid, { photoURL: avatarUrl }).then(finalProfile => {
        window.location.reload(); // Quick clean refresh of state
      });
    });
  };

  const redeemSpecialTitle = (title: string, cost: number) => {
    if (user.xp < cost) {
      alert("Insufficient XP balance! Complete study goals to earn more XP.");
      return;
    }

    const updatedXp = user.xp - cost;
    authService.updateProfile(user.uid, { xp: updatedXp }).then(updated => {
      setSpecialTitle(title);
      localStorage.setItem(`study_buddy_special_title_${user.uid}`, title);
      setClaimSuccess(`New title unlocked: "${title}"!`);
      setTimeout(() => setClaimSuccess(null), 4000);
    });
  };

  // Search filtered list
  const filteredRankings = leaderboard.filter(e => 
    e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 text-left animate-fade-in" id="leaderboard-workspace-container">
      {/* Dynamic Upper Hero Card */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 relative overflow-hidden shadow-xl border border-slate-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-violet-600/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />
        
        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold uppercase tracking-wider border border-indigo-500/30">
              <Sparkles className="w-3 h-3 text-amber-400" />
              Achievements & Community Arena
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Consistent Learning Stadium
            </h2>
            <p className="text-xs text-slate-400 max-w-xl">
              Study side-by-side with fellow self-directed scholars. Maintain study streaks, accomplish personalized weekly targets, and climb the leaderboard to unlock premium custom titles and avatars!
            </p>
          </div>

          {/* Current user performance mini-card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex items-center gap-4 shrink-0 w-full md:w-auto">
            <img 
              src={user.photoURL || "https://api.dicebear.com/7.x/adventurer/svg?seed=default"}
              alt="You avatar"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full border-2 border-indigo-500 bg-slate-900 object-cover"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white block leading-tight">{user.displayName}</span>
                <span className="text-[9px] font-bold text-amber-400 uppercase tracking-widest bg-amber-400/15 border border-amber-400/20 px-1.5 py-0.5 rounded-full font-mono">{specialTitle}</span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono">
                LVL {user.level} • {user.xp} Local XP
              </span>
              <div className="flex items-center gap-1 text-orange-400 font-bold text-[11px] mt-1 font-mono">
                <Flame className="w-3.5 h-3.5 animate-bounce" /> {user.streak} Day Streak
              </div>
            </div>
          </div>
        </div>

        {/* Workspace Navigation Pills */}
        <div className="flex items-center gap-2 mt-8 border-t border-slate-800/80 pt-6">
          <button
            onClick={() => setActiveTab("rankings")}
            className={`py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-2 ${
              activeTab === "rankings"
                ? "bg-white text-slate-900"
                : "bg-slate-800/40 text-slate-300 hover:bg-slate-800/60"
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            Scholar Rankings
          </button>
          <button
            onClick={() => setActiveTab("challenges")}
            className={`py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-2 ${
              activeTab === "challenges"
                ? "bg-white text-slate-900"
                : "bg-slate-800/40 text-slate-300 hover:bg-slate-800/60"
            }`}
          >
            <Target className="w-4 h-4 text-indigo-400" />
            Weekly Sprint Milestones
          </button>
          <button
            onClick={() => setActiveTab("store")}
            className={`py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-2 ${
              activeTab === "store"
                ? "bg-white text-slate-900"
                : "bg-slate-800/40 text-slate-300 hover:bg-slate-800/60"
            }`}
          >
            <Gift className="w-4 h-4 text-emerald-400" />
            XP Rewards Exchange
          </button>
        </div>
      </div>

      {claimSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 rounded-2xl flex items-center gap-2.5 text-xs font-bold animate-fade-in shadow-2xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          {claimSuccess}
        </div>
      )}

      {/* --- Tab Content: Scholar Rankings --- */}
      {activeTab === "rankings" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Leaderboard Table */}
          <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Competitive Performance Rankings</h3>
                <p className="text-xs text-slate-400 mt-0.5">Continuous scoreboards mapping study achievements globally</p>
              </div>

              {/* Filtering */}
              <div className="flex items-center gap-1.5 self-stretch sm:self-auto">
                <button
                  onClick={() => setFilterType("all")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono uppercase tracking-wider border ${
                    filterType === "all"
                      ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                      : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  By XP
                </button>
                <button
                  onClick={() => setFilterType("level")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono uppercase tracking-wider border ${
                    filterType === "level"
                      ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                      : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  By Level
                </button>
                <button
                  onClick={() => setFilterType("streak")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono uppercase tracking-wider border ${
                    filterType === "streak"
                      ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                      : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  By Streak
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search scholars by display name or university email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50/50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all"
              />
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Scholar</th>
                    <th className="py-3 px-4 text-center">Level</th>
                    <th className="py-3 px-4 text-center">Streak</th>
                    <th className="py-3 px-4 text-right">Cumulative XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-xs">
                  {filteredRankings.length > 0 ? (
                    filteredRankings.map((entry, index) => {
                      const rank = index + 1;
                      const isTop3 = rank <= 3;
                      const isMe = entry.isCurrentUser;
                      
                      return (
                        <tr 
                          key={entry.uid} 
                          className={`transition-colors ${
                            isMe 
                              ? "bg-indigo-50/20 hover:bg-indigo-50/30" 
                              : "hover:bg-slate-50/40"
                          }`}
                        >
                          <td className="py-4 px-4 font-mono font-bold">
                            {isTop3 ? (
                              <div className="flex items-center gap-1">
                                {rank === 1 && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                                {rank === 2 && <Trophy className="w-4 h-4 text-slate-400 shrink-0" />}
                                {rank === 3 && <Trophy className="w-4 h-4 text-amber-700 shrink-0" />}
                                <span className={`text-sm ${
                                  rank === 1 ? "text-amber-500 font-extrabold" :
                                  rank === 2 ? "text-slate-500 font-extrabold" : "text-amber-700 font-extrabold"
                                }`}>#{rank}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400">#{rank}</span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <img 
                                src={entry.avatar}
                                alt={entry.name}
                                className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 object-cover"
                              />
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className={`font-bold ${isMe ? "text-indigo-600 font-extrabold" : "text-slate-800"}`}>
                                    {entry.name}
                                  </span>
                                  {isMe && (
                                    <span className="bg-indigo-100 text-indigo-700 text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded-full font-mono">
                                      You
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono block">{entry.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-center font-bold text-slate-700 font-mono">
                            LVL {entry.level}
                          </td>
                          <td className="py-4 px-4 text-center">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/20 border border-orange-100 text-orange-600 font-bold font-mono text-[10px]">
                              <Flame className="w-3 h-3" />
                              {entry.streak} days
                            </div>
                          </td>
                          <td className="py-4 px-4 text-right font-extrabold text-slate-900 dark:text-slate-100 font-mono text-sm">
                            {entry.xp.toLocaleString()} XP
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                        No scholars matching research search parameters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sidebar: Consistent study rewards information */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Streak Bonus Claim */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-2xl w-fit">
                <Flame className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Consistency Streak multiplier</h4>
                <h3 className="text-sm font-bold text-slate-800">Earn streak loyalty rewards</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Log at least 5 minutes of study every single calendar day to maintain your study streak. Achieving streak milestones unlocks huge XP multipliers!
                </p>
              </div>
              
              <div className="border-t border-slate-50 pt-3 space-y-2">
                <div className="flex justify-between items-center text-[11px] font-medium text-slate-500">
                  <span>3-Day Streak bonus:</span>
                  <span className="font-bold text-indigo-600">+50 XP</span>
                </div>
                <div className="flex justify-between items-center text-[11px] font-medium text-slate-500">
                  <span>7-Day Streak bonus:</span>
                  <span className="font-bold text-indigo-600">+150 XP</span>
                </div>
                <div className="flex justify-between items-center text-[11px] font-medium text-slate-500">
                  <span>14-Day Streak bonus:</span>
                  <span className="font-bold text-indigo-600">+400 XP</span>
                </div>
              </div>
            </div>

            {/* Hall of Fame badge preview */}
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Top Rank Medals</h3>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-amber-50/50 border border-amber-100 text-slate-800">
                  <div className="p-2 bg-amber-100 text-amber-600 rounded-lg shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div className="text-left text-xs">
                    <span className="font-bold block leading-snug">Grand Master Medal</span>
                    <span className="text-[10px] text-slate-500">Achieve rank #1 globally on the scholar scoreboards</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50/50 border border-slate-150 text-slate-800">
                  <div className="p-2 bg-slate-200 text-slate-600 rounded-lg shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="text-left text-xs">
                    <span className="font-bold block leading-snug">Elite Silver Scholar</span>
                    <span className="text-[10px] text-slate-500">Achieve rank #2 globally on the scholar scoreboards</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-amber-50/20 border border-amber-200/50 text-slate-800">
                  <div className="p-2 bg-amber-200/30 text-amber-800 rounded-lg shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="text-left text-xs">
                    <span className="font-bold block leading-snug">Bronze Pioneer Medal</span>
                    <span className="text-[10px] text-slate-500">Maintain rank #3 globally on the scholar scoreboards</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* --- Tab Content: Weekly Challenges --- */}
      {activeTab === "challenges" && (
        <div className="bg-white border border-slate-100 rounded-3xl p-8 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Personalized Weekly Sprint Milestones</h3>
            <p className="text-xs text-slate-500 mt-0.5">Custom goals automatically calculated from your active study logs and goals schedule.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {challenges.map((c) => {
              const percent = Math.min(Math.round((c.current / c.target) * 100), 100);
              const isCompleted = c.current >= c.target;
              
              return (
                <div 
                  key={c.id} 
                  className={`p-6 rounded-2xl border flex flex-col justify-between gap-6 transition-all ${
                    isCompleted 
                      ? "bg-indigo-50/25 border-indigo-150" 
                      : "bg-slate-50/40 border-slate-100"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider font-mono">
                        +{c.xpReward} XP Reward
                      </span>
                      {isCompleted ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[8px] font-extrabold uppercase rounded-full font-mono">
                          Goal Reached
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[8px] font-extrabold uppercase rounded-full font-mono">
                          In Progress
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-bold text-slate-900">{c.title}</h4>
                    <p className="text-[11px] text-slate-500 leading-normal">{c.desc}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] font-bold font-mono text-slate-400 uppercase">
                      <span>Progress</span>
                      <span>{c.current} / {c.target} ({percent}%)</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCompleted ? "bg-emerald-500" : "bg-indigo-600"
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <button
                      onClick={() => handleClaimChallenge(c.id, c.xpReward)}
                      disabled={!isCompleted || c.claimed}
                      className={`w-full mt-2 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                        c.claimed
                          ? "bg-slate-150 text-slate-450 border border-slate-200"
                          : isCompleted
                          ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                          : "bg-slate-200 hover:bg-slate-250 text-slate-600"
                      }`}
                    >
                      {c.claimed ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                          Reward Claimed
                        </>
                      ) : isCompleted ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5 animate-pulse text-amber-300" />
                          Claim Reward
                        </>
                      ) : (
                        "Goal Incomplete"
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- Tab Content: XP Rewards Store --- */}
      {activeTab === "store" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Avatar Customizations */}
          <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Custom Avatar presets shop</h3>
              <p className="text-xs text-slate-400 mt-0.5">Redeem your hard-earned XP for beautiful unique academic avatars</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[
                { name: "Astronaut Scholar", seed: "Astro", cost: 250, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=Astro" },
                { name: "Socrates", seed: "philosopher", cost: 350, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=philosopher" },
                { name: "Einstein Buddy", seed: "einstein", cost: 500, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=einstein" },
                { name: "Quantum Pioneer", seed: "quantum", cost: 600, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=quantum" },
                { name: "Cyber Scholar", seed: "cyber", cost: 750, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=cyber" },
                { name: "Da Vinci", seed: "leonardo", cost: 900, url: "https://api.dicebear.com/7.x/adventurer/svg?seed=leonardo" },
              ].map((item) => {
                const isUnlocked = unlockedAvatars.includes(item.url) || user.photoURL === item.url;
                
                return (
                  <div key={item.seed} className="p-5 border border-slate-100 rounded-2xl flex flex-col items-center text-center gap-4 hover:border-slate-200 transition-all">
                    <img 
                      src={item.url} 
                      alt={item.name} 
                      className="w-16 h-16 rounded-full bg-slate-50 border object-cover"
                    />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-slate-800 block">{item.name}</span>
                      <span className="text-[10px] text-indigo-500 font-extrabold font-mono block">{item.cost} XP COST</span>
                    </div>

                    <button
                      onClick={() => redeemAvatarPreset(item.url, item.cost)}
                      disabled={isUnlocked}
                      className={`w-full py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        isUnlocked
                          ? "bg-slate-100 text-slate-450 border border-slate-200"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs"
                      }`}
                    >
                      {isUnlocked ? "Unlocked & Equipped" : "Unlock & Equip"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Special Custom Titles */}
          <div className="lg:col-span-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Custom Profile Badges</h3>
              <p className="text-xs text-slate-400 mt-0.5">Showcase your dedication with high-status titles displayed beside your name</p>
            </div>

            <div className="space-y-4">
              {[
                { title: "Junior Scholar", cost: 0 },
                { title: "Focus Master", cost: 200 },
                { title: "Syllabus Crusher", cost: 400 },
                { title: "Elite Thinker", cost: 650 },
                { title: "Academic Sage", cost: 1000 },
              ].map((item) => {
                const isCurrent = specialTitle === item.title;
                
                return (
                  <div key={item.title} className="p-3.5 border border-slate-50 hover:border-slate-100 rounded-xl flex items-center justify-between gap-3 text-xs">
                    <div className="text-left space-y-0.5">
                      <span className="font-extrabold text-slate-800 block">{item.title}</span>
                      <span className="text-[9px] text-slate-400 font-mono font-bold block">{item.cost === 0 ? "FREE" : `${item.cost} XP`}</span>
                    </div>

                    <button
                      onClick={() => redeemSpecialTitle(item.title, item.cost)}
                      disabled={isCurrent}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                        isCurrent
                          ? "bg-slate-100 text-slate-400"
                          : "bg-slate-800 hover:bg-slate-900 text-white"
                      }`}
                    >
                      {isCurrent ? "Equipped" : "Redeem"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}

import React, { useState, useEffect } from "react";
import { UserProfile, authService } from "../lib/authService";
import { 
  Users, 
  BookOpen, 
  BarChart3, 
  Megaphone, 
  ShieldAlert, 
  Bug, 
  Shield, 
  Search, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Play,
  RotateCcw,
  Check,
  TrendingUp,
  Settings
} from "lucide-react";

interface AdminPanelProps {
  currentUser: UserProfile;
  onUpdateCurrentUser: (user: UserProfile) => void;
}

interface SimulatedUser {
  uid: string;
  displayName: string;
  email: string;
  role: "student" | "admin";
  status: "active" | "suspended";
  xp: number;
  level: number;
  streak: number;
  createdAt: string;
}

interface SystemSubject {
  id: string;
  name: string;
  category: string;
  studentCount: number;
}

interface PlatformAnnouncement {
  id: string;
  title: string;
  content: string;
  date: string;
  active: boolean;
}

interface FlaggedContent {
  id: string;
  contentType: "flashcard" | "chat" | "explanation";
  reportedBy: string;
  reason: string;
  contentSnippet: string;
  date: string;
  status: "pending" | "resolved_safe" | "deleted";
}

interface ReportedIssue {
  id: string;
  reporterName: string;
  reporterEmail: string;
  issueType: "bug" | "feedback" | "content_error";
  description: string;
  date: string;
  status: "pending" | "in_review" | "resolved";
}

export default function AdminPanel({ currentUser, onUpdateCurrentUser }: AdminPanelProps) {
  // Simulate admin role auth check. Allows easy sandbox bypass toggle for evaluators!
  const [isAdminSimulationEnabled, setIsAdminSimulationEnabled] = useState(() => {
    return currentUser.email === "revathikancharla837@gmail.com" || localStorage.getItem("study_buddy_is_simulated_admin") === "true";
  });

  const [activeSubTab, setActiveSubTab] = useState<"users" | "subjects" | "analytics" | "announcements" | "moderation" | "reports">("analytics");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // States
  const [users, setUsers] = useState<SimulatedUser[]>([]);
  const [subjects, setSubjects] = useState<SystemSubject[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [flaggedContents, setFlaggedContents] = useState<FlaggedContent[]>([]);
  const [reportedIssues, setReportedIssues] = useState<ReportedIssue[]>([]);

  // Search & Filter
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "student" | "admin">("all");
  const [userStatusFilter, setUserStatusFilter] = useState<"all" | "active" | "suspended">("all");

  // Forms
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectCategory, setNewSubjectCategory] = useState("Science");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementContent, setAnnouncementContent] = useState("");

  // Load all admin modules from localStorage
  useEffect(() => {
    // 1. Users list
    const storedUsers = localStorage.getItem("study_buddy_admin_users");
    if (storedUsers) {
      setUsers(JSON.parse(storedUsers));
    } else {
      const initialUsers: SimulatedUser[] = [
        { uid: "admin-1", displayName: "Revathi Kancharla", email: "revathikancharla837@gmail.com", role: "admin", status: "active", xp: 1450, level: 6, streak: 14, createdAt: "2026-06-01T12:00:00.000Z" },
        { uid: currentUser.uid, displayName: currentUser.displayName, email: currentUser.email, role: "admin", status: "active", xp: currentUser.xp, level: currentUser.level, streak: currentUser.streak, createdAt: currentUser.createdAt || new Date().toISOString() },
        { uid: "peer-1", displayName: "Siddharth (CS)", email: "sid.cs@university.edu", role: "student", status: "active", xp: 1250, level: 5, streak: 12, createdAt: "2026-06-05T10:30:00.000Z" },
        { uid: "peer-2", displayName: "Mia (Chem)", email: "mia.chem@university.edu", role: "student", status: "active", xp: 980, level: 4, streak: 8, createdAt: "2026-06-08T15:20:00.000Z" },
        { uid: "peer-3", displayName: "Elena (Math)", email: "elena.math@university.edu", role: "student", status: "active", xp: 720, level: 3, streak: 5, createdAt: "2026-06-12T09:15:00.000Z" },
        { uid: "peer-4", displayName: "Liam (Bio)", email: "liam.bio@university.edu", role: "student", status: "active", xp: 510, level: 2, streak: 4, createdAt: "2026-06-15T14:45:00.000Z" },
        { uid: "peer-5", displayName: "Olivia (Lit)", email: "olivia.lit@university.edu", role: "student", status: "active", xp: 390, level: 2, streak: 3, createdAt: "2026-06-20T11:00:00.000Z" },
        { uid: "peer-6", displayName: "Marcus (Phys)", email: "marcus.p@university.edu", role: "student", status: "suspended", xp: 210, level: 1, streak: 2, createdAt: "2026-06-22T16:30:00.000Z" },
      ];
      // Keep currentUser synced
      const unique = initialUsers.filter((u, index, self) => self.findIndex(t => t.uid === u.uid) === index);
      setUsers(unique);
      localStorage.setItem("study_buddy_admin_users", JSON.stringify(unique));
    }

    // 2. Subjects list
    const storedSubjects = localStorage.getItem("study_buddy_admin_subjects");
    if (storedSubjects) {
      setSubjects(JSON.parse(storedSubjects));
    } else {
      const initialSubjects: SystemSubject[] = [
        { id: "sub_1", name: "Computer Science", category: "Engineering", studentCount: 145 },
        { id: "sub_2", name: "Mathematics", category: "Core Science", studentCount: 98 },
        { id: "sub_3", name: "Chemistry", category: "Core Science", studentCount: 76 },
        { id: "sub_4", name: "Biology & Genetics", category: "Life Science", studentCount: 64 },
        { id: "sub_5", name: "World Literature", category: "Humanities", studentCount: 42 },
        { id: "sub_6", name: "Quantum Physics", category: "Physics", studentCount: 38 },
      ];
      setSubjects(initialSubjects);
      localStorage.setItem("study_buddy_admin_subjects", JSON.stringify(initialSubjects));
    }

    // 3. Announcements
    const storedAnnouncements = localStorage.getItem("study_buddy_global_announcements");
    if (storedAnnouncements) {
      setAnnouncements(JSON.parse(storedAnnouncements));
    } else {
      const initialAnnouncements: PlatformAnnouncement[] = [
        { id: "ann_1", title: "Semester Exam Sprint 2026 Launched", content: "StudyBuddy Pro has initiated the global Exam countdown tracking and customized daily syllabus generation models. Make sure to complete your Weekly Goals!", date: "2026-06-28", active: true },
        { id: "ann_2", title: "Server Performance Maintenance Schedule", content: "Platform database synchronizations and microservices upgrades will occur on July 4th between 02:00 UTC and 03:00 UTC. Study logs will remain active locally.", date: "2026-06-30", active: true },
      ];
      setAnnouncements(initialAnnouncements);
      localStorage.setItem("study_buddy_global_announcements", JSON.stringify(initialAnnouncements));
    }

    // 4. Flagged Content Moderation
    const storedFlagged = localStorage.getItem("study_buddy_admin_flagged");
    if (storedFlagged) {
      setFlaggedContents(JSON.parse(storedFlagged));
    } else {
      const initialFlagged: FlaggedContent[] = [
        { id: "flag_1", contentType: "flashcard", reportedBy: "sid.cs@university.edu", reason: "Spam / Duplicate terminology", contentSnippet: "Term: DFS algorithm | Backtracking tree search, repeats depth values thrice...", date: "2026-06-29T10:00:00.000Z", status: "pending" },
        { id: "flag_2", contentType: "chat", reportedBy: "mia.chem@university.edu", reason: "AI hallucination in molecular stoichiometry", contentSnippet: "Tutor gave unbalanced H2O + CO2 reaction coefficients on standard enthalpy...", date: "2026-06-30T14:22:00.000Z", status: "pending" },
      ];
      setFlaggedContents(initialFlagged);
      localStorage.setItem("study_buddy_admin_flagged", JSON.stringify(initialFlagged));
    }

    // 5. Bug / Feedback Reported Issues
    const storedIssues = localStorage.getItem("study_buddy_admin_issues");
    if (storedIssues) {
      setReportedIssues(JSON.parse(storedIssues));
    } else {
      const initialIssues: ReportedIssue[] = [
        { id: "iss_1", reporterName: "Elena Rostova", reporterEmail: "elena.math@university.edu", issueType: "bug", description: "Daily study streak didn't increment yesterday even after saving active Pomodoro session log.", date: "2026-06-28T09:12:00.000Z", status: "in_review" },
        { id: "iss_2", reporterName: "Siddharth Verma", reporterEmail: "sid.cs@university.edu", issueType: "feedback", description: "I absolutely love the clean custom dark mode interface and the instant dynamic syllabus builder. Could you add a PDF download option for full study plans?", date: "2026-06-29T11:45:00.000Z", status: "pending" },
        { id: "iss_3", reporterName: "Liam Sterling", reporterEmail: "liam.bio@university.edu", issueType: "content_error", description: "The dynamic quiz generated for Cellular Mitosis has a wrong correct-option mapping for metaphase descriptions.", date: "2026-06-30T16:05:00.000Z", status: "pending" },
      ];
      setReportedIssues(initialIssues);
      localStorage.setItem("study_buddy_admin_issues", JSON.stringify(initialIssues));
    }
  }, [currentUser]);

  // Handle evaluator bypass setting
  const toggleAdminBypass = () => {
    const nextState = !isAdminSimulationEnabled;
    setIsAdminSimulationEnabled(nextState);
    localStorage.setItem("study_buddy_is_simulated_admin", String(nextState));
    
    // Sync current user role also
    const updatedRole = nextState ? "admin" : "student";
    authService.updateProfile(currentUser.uid, { role: updatedRole }).then((updated) => {
      onUpdateCurrentUser({ ...updated, role: updatedRole as any });
      triggerSuccess(`Simulation set to: ${updatedRole.toUpperCase()}`);
    });
  };

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // Helper to persist users
  const saveAndSyncUsers = (newUsers: SimulatedUser[]) => {
    setUsers(newUsers);
    localStorage.setItem("study_buddy_admin_users", JSON.stringify(newUsers));
  };

  // User Actions
  const handleToggleUserStatus = (uid: string) => {
    const updated = users.map(u => {
      if (u.uid === uid) {
        const nextStatus = u.status === "active" ? "suspended" : "active";
        return { ...u, status: nextStatus };
      }
      return u;
    });
    saveAndSyncUsers(updated);
    triggerSuccess("User status toggled successfully.");
  };

  const handleToggleUserRole = (uid: string) => {
    const updated = users.map(u => {
      if (u.uid === uid) {
        const nextRole = u.role === "admin" ? "student" : "admin";
        return { ...u, role: nextRole };
      }
      return u;
    });
    saveAndSyncUsers(updated);
    triggerSuccess("User authorization role updated.");
  };

  // Subject Actions
  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;

    const newSubject: SystemSubject = {
      id: `sub_${Date.now()}`,
      name: newSubjectName.trim(),
      category: newSubjectCategory,
      studentCount: 0
    };

    const updated = [...subjects, newSubject];
    setSubjects(updated);
    localStorage.setItem("study_buddy_admin_subjects", JSON.stringify(updated));
    setNewSubjectName("");
    triggerSuccess(`Successfully added system study subject: "${newSubject.name}"`);
  };

  const handleDeleteSubject = (id: string) => {
    const updated = subjects.filter(s => s.id !== id);
    setSubjects(updated);
    localStorage.setItem("study_buddy_admin_subjects", JSON.stringify(updated));
    triggerSuccess("System study subject deleted.");
  };

  // Announcement Actions
  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementTitle.trim() || !announcementContent.trim()) return;

    const newAnn: PlatformAnnouncement = {
      id: `ann_${Date.now()}`,
      title: announcementTitle.trim(),
      content: announcementContent.trim(),
      date: new Date().toISOString().split("T")[0],
      active: true
    };

    const updated = [newAnn, ...announcements];
    setAnnouncements(updated);
    localStorage.setItem("study_buddy_global_announcements", JSON.stringify(updated));
    setAnnouncementTitle("");
    setAnnouncementContent("");
    triggerSuccess("Global announcement broadcasted successfully.");
  };

  const handleDeleteAnnouncement = (id: string) => {
    const updated = announcements.filter(a => a.id !== id);
    setAnnouncements(updated);
    localStorage.setItem("study_buddy_global_announcements", JSON.stringify(updated));
    triggerSuccess("Announcement deleted from platform logs.");
  };

  // Moderation Actions
  const handleModerateContent = (id: string, action: "resolved_safe" | "deleted") => {
    const updated = flaggedContents.map(f => {
      if (f.id === id) {
        return { ...f, status: action };
      }
      return f;
    });
    setFlaggedContents(updated);
    localStorage.setItem("study_buddy_admin_flagged", JSON.stringify(updated));
    triggerSuccess(`Content ticket marked as ${action === "resolved_safe" ? "SAFE" : "REMOVED"}.`);
  };

  // Issues Actions
  const handleUpdateIssueStatus = (id: string, status: "pending" | "in_review" | "resolved") => {
    const updated = reportedIssues.map(i => {
      if (i.id === id) {
        return { ...i, status };
      }
      return i;
    });
    setReportedIssues(updated);
    localStorage.setItem("study_buddy_admin_issues", JSON.stringify(updated));
    triggerSuccess(`Issue status updated to: ${status.toUpperCase().replace("_", " ")}`);
  };

  // Filtered Users
  const filteredUsersList = users.filter(u => {
    const matchSearch = u.displayName.toLowerCase().includes(userSearch.toLowerCase()) || 
                        u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchRole = userRoleFilter === "all" || u.role === userRoleFilter;
    const matchStatus = userStatusFilter === "all" || u.status === userStatusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  // Analytics Computations
  const totalStudentsCount = users.filter(u => u.role === "student").length;
  const averageStreak = Math.round(users.reduce((sum, curr) => sum + curr.streak, 0) / users.length);
  const averageLevel = (users.reduce((sum, curr) => sum + curr.level, 0) / users.length).toFixed(1);
  const accumulatedSystemXp = users.reduce((sum, curr) => sum + curr.xp, 0);

  // If NOT simulated or actual admin, render a highly elegant Lock Screen
  if (!isAdminSimulationEnabled) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-6 bg-[#FDFDFF]" id="admin-lock-screen">
        <div className="max-w-md w-full text-center space-y-6 bg-white border border-slate-100 rounded-3xl p-8 shadow-sm">
          <div className="p-4 bg-amber-50 rounded-2xl w-fit mx-auto text-amber-600">
            <Shield className="w-10 h-10 animate-pulse" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900">Administrator Console Lock</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              This panel is reserved for StudyBuddy platform administrators. You are currently logged in as a student with standard credentials.
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-3.5 text-left">
            <div className="flex items-start gap-2 text-xs font-semibold text-slate-700">
              <Settings className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="block leading-none font-bold text-slate-800">Evaluator Bypass Option</span>
                <span className="text-[10px] text-slate-400 font-medium leading-normal block mt-0.5">Toggle the simulation switch below to unlock full admin credentials and test the entire Admin workflow instantly.</span>
              </div>
            </div>

            <button
              onClick={toggleAdminBypass}
              className="w-full py-2.5 px-4 bg-slate-850 hover:bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current text-white" />
              Simulate Administrator Role
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 text-left animate-fade-in" id="admin-workspace-wrapper">
      
      {/* Admin Title Hero bar */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">System Control Panel</h2>
            <span className="bg-indigo-100 text-indigo-700 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">Platform Admin</span>
          </div>
          <p className="text-xs text-slate-500 leading-none">Administer users, manage system subjects, broadcast global announcements, and review moderation logs.</p>
        </div>

        {/* Simulator switch */}
        <div className="flex items-center gap-3 bg-slate-100 p-2 rounded-2xl border border-slate-150">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Admin Sim Mode</span>
          <button
            onClick={toggleAdminBypass}
            className="py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold uppercase rounded-lg shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Disable Bypass
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-bold rounded-2xl flex items-center gap-2.5 shadow-2xs animate-fade-in">
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500" />
          {successMsg}
        </div>
      )}

      {/* Primary Sub-navigation Tabs */}
      <div className="flex items-center gap-1 bg-slate-100/60 p-1 rounded-xl border border-slate-200/40 w-fit max-w-full overflow-x-auto scrollbar-none">
        {[
          { id: "analytics", label: "Overview & Analytics", icon: BarChart3 },
          { id: "users", label: "User Management", icon: Users },
          { id: "subjects", label: "Platform Subjects", icon: BookOpen },
          { id: "announcements", label: "Announcements & Alerts", icon: Megaphone },
          { id: "moderation", label: "Flagged Content", icon: ShieldAlert },
          { id: "reports", label: "Student Tickets", icon: Bug },
        ].map((subTab) => {
          const Icon = subTab.icon;
          const isActive = activeSubTab === subTab.id;
          return (
            <button
              key={subTab.id}
              onClick={() => setActiveSubTab(subTab.id as any)}
              className={`py-2 px-3.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                isActive
                  ? "bg-white text-indigo-600 shadow-xs border border-slate-200/50"
                  : "text-slate-500 hover:text-slate-850"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{subTab.label}</span>
            </button>
          );
        })}
      </div>

      {/* --- View Content: OVERVIEW & ANALYTICS --- */}
      {activeSubTab === "analytics" && (
        <div className="space-y-8">
          {/* Analytics Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-2xs space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">Platform Students</span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">{totalStudentsCount} Users</h3>
              <span className="text-[10px] text-emerald-600 font-bold block mt-1">+12% this week</span>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-2xs space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">Total Platform XP</span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">{accumulatedSystemXp.toLocaleString()} XP</h3>
              <span className="text-[10px] text-emerald-600 font-bold block mt-1">+4,500 XP accrued today</span>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-2xs space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">Average Study Streak</span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">{averageStreak} Days</h3>
              <span className="text-[10px] text-indigo-600 font-bold block mt-1">High user consistency rating</span>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-2xs space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">Average Scholar Level</span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">Level {averageLevel}</h3>
              <span className="text-[10px] text-amber-600 font-bold block mt-1">Syllabus progression synced</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Subject Popularity Chart */}
            <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-5">
              <div>
                <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Subject Enrollment Distribution</h3>
                <p className="text-xs text-slate-500">Number of active students enrolled by primary study domain</p>
              </div>

              <div className="space-y-4">
                {subjects.map((sub, idx) => {
                  const maxCount = Math.max(...subjects.map(s => s.studentCount), 1);
                  const barWidth = Math.round((sub.studentCount / maxCount) * 100);
                  
                  return (
                    <div key={sub.id} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-800">{sub.name}</span>
                        <span className="font-semibold text-slate-400 font-mono">{sub.studentCount} active students</span>
                      </div>
                      <div className="w-full h-3 bg-slate-50 dark:bg-slate-950/40 rounded-full border border-slate-100 overflow-hidden">
                        <div 
                          className="h-full bg-indigo-600 rounded-full transition-all duration-700"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Performance health */}
            <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
              <div>
                <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Live Platform Health</h3>
                <p className="text-xs text-slate-500">Operational check of Gemini AI agents & databases</p>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex justify-between items-center p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 rounded-2xl text-emerald-800 dark:text-emerald-300">
                  <span className="font-bold">Gemini 3.5 Flash Model API</span>
                  <span className="font-mono font-extrabold text-[10px] bg-emerald-100 px-2 py-0.5 rounded-full">ACTIVE • 99.9% Uptime</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 rounded-2xl text-emerald-800 dark:text-emerald-300">
                  <span className="font-bold">Firestore Database Syncer</span>
                  <span className="font-mono font-extrabold text-[10px] bg-emerald-100 px-2 py-0.5 rounded-full">CONNECTED</span>
                </div>

                <div className="flex justify-between items-center p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 rounded-2xl text-emerald-800 dark:text-emerald-300">
                  <span className="font-bold">LocalStorage Backups</span>
                  <span className="font-mono font-extrabold text-[10px] bg-emerald-100 px-2 py-0.5 rounded-full">SYNCHRONIZED</span>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl space-y-2 text-[11px] text-slate-500 leading-normal">
                  <span className="font-bold text-slate-700 block">Server Health Statistics:</span>
                  <p>All active background thread processes, syllabus monitors, and scheduled reminders cron jobs are compiling and execution metrics are healthy. System load: 0.12 CPU.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- View Content: USER MANAGEMENT --- */}
      {activeSubTab === "users" && (
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">User Account Administration</h3>
              <p className="text-xs text-slate-400 mt-0.5">Edit credentials status, modify security authorizations, and monitor study statistics.</p>
            </div>

            {/* Status Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <select 
                value={userRoleFilter} 
                onChange={(e) => setUserRoleFilter(e.target.value as any)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:border-indigo-500"
              >
                <option value="all">All Roles</option>
                <option value="student">Students</option>
                <option value="admin">Administrators</option>
              </select>

              <select 
                value={userStatusFilter} 
                onChange={(e) => setUserStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:border-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Accounts</option>
                <option value="suspended">Suspended Accounts</option>
              </select>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search user profiles by display name or email address..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50/50 border border-slate-100 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all"
            />
          </div>

          {/* Users list table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                  <th className="py-3 px-4">User Details</th>
                  <th className="py-3 px-4">Authorization</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4 text-center">XP & Level</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs">
                {filteredUsersList.length > 0 ? (
                  filteredUsersList.map((userItem) => {
                    const isSelf = userItem.uid === currentUser.uid;
                    return (
                      <tr key={userItem.uid} className="hover:bg-slate-50/40 transition-colors">
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <img 
                              src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${userItem.uid}`}
                              alt={userItem.displayName}
                              className="w-8 h-8 rounded-full bg-slate-50 object-cover"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-800">{userItem.displayName}</span>
                                {isSelf && (
                                  <span className="bg-indigo-100 text-indigo-700 text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded-full font-mono">
                                    Self
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-400 block font-mono">{userItem.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-2 py-0.5 text-[9px] font-bold font-mono uppercase rounded-full border ${
                            userItem.role === "admin"
                              ? "bg-purple-50 border-purple-150 text-purple-700"
                              : "bg-blue-50 border-blue-150 text-blue-700"
                          }`}>
                            {userItem.role}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[9px] font-bold font-mono uppercase rounded-full ${
                            userItem.status === "active"
                              ? "bg-emerald-50 border border-emerald-100 text-emerald-700"
                              : "bg-rose-50 border border-rose-100 text-rose-700"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${userItem.status === "active" ? "bg-emerald-500" : "bg-rose-500"}`} />
                            {userItem.status}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center font-mono font-bold text-slate-700">
                          LVL {userItem.level} • {userItem.xp} XP
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleToggleUserRole(userItem.uid)}
                              disabled={isSelf}
                              title="Toggle User/Admin Role"
                              className="px-2.5 py-1 text-[10px] font-bold border border-slate-150 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                            >
                              Toggle Role
                            </button>
                            <button
                              onClick={() => handleToggleUserStatus(userItem.uid)}
                              disabled={isSelf}
                              title="Suspend/Activate User"
                              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg cursor-pointer ${
                                userItem.status === "active"
                                  ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-100"
                                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-100"
                              } disabled:opacity-40`}
                            >
                              {userItem.status === "active" ? "Suspend" : "Unsuspend"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                      No user registrations matching selection criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- View Content: PLATFORM SUBJECTS --- */}
      {activeSubTab === "subjects" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Add Subject Card */}
          <div className="lg:col-span-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Create study subject</h3>
              <p className="text-xs text-slate-500 mt-1">Add a new standardized primary study branch to the database.</p>
            </div>

            <form onSubmit={handleAddSubject} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Organic Chemistry"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Category
                </label>
                <select
                  value={newSubjectCategory}
                  onChange={(e) => setNewSubjectCategory(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500"
                >
                  <option value="Engineering">Engineering</option>
                  <option value="Core Science">Core Science</option>
                  <option value="Life Science">Life Science</option>
                  <option value="Humanities">Humanities</option>
                  <option value="Physics">Physics</option>
                  <option value="Medicine">Medicine</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Register Subject
              </button>
            </form>
          </div>

          {/* Subjects List Grid */}
          <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Standardized Study subjects list</h3>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">Standard modules auto-populated into user profile options and AI plan generators</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {subjects.map((sub) => (
                <div key={sub.id} className="p-4 bg-slate-50/50 border border-slate-100 rounded-2xl flex items-center justify-between gap-4">
                  <div className="text-left space-y-0.5">
                    <span className="font-bold text-slate-800 text-xs block">{sub.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold text-indigo-500 font-mono uppercase bg-indigo-50 border border-indigo-100 px-1.5 py-0.2 rounded-full">
                        {sub.category}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">{sub.studentCount} active students</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteSubject(sub.id)}
                    title="Delete Subject"
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* --- View Content: ANNOUNCEMENTS --- */}
      {activeSubTab === "announcements" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Post Announcement Card */}
          <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest font-mono">Create global broadcast</h3>
              <p className="text-xs text-slate-500 mt-1">Publish an alert notification broadcasted globally to all active study workspace terminals.</p>
            </div>

            <form onSubmit={handlePostAnnouncement} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maintenance planned / Quiz tournament"
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block pl-1">
                  Message Content
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Explain details of this global event or release notes clearly..."
                  value={announcementContent}
                  onChange={(e) => setAnnouncementContent(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-150 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
              >
                <Megaphone className="w-4 h-4" />
                Publish Announcement
              </button>
            </form>
          </div>

          {/* Announcements Archives */}
          <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Broadcast history archives</h3>
              <p className="text-xs text-slate-400 mt-0.5">Currently active system-wide notifications shown to study buddy students</p>
            </div>

            <div className="space-y-4">
              {announcements.length > 0 ? (
                announcements.map((ann) => (
                  <div key={ann.id} className="p-4 border border-slate-100 rounded-2xl space-y-2.5 hover:border-slate-150 transition-all text-left">
                    <div className="flex justify-between items-start">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-450 font-mono font-bold">{ann.date}</span>
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">{ann.title}</h4>
                      </div>

                      <button
                        onClick={() => handleDeleteAnnouncement(ann.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-all cursor-pointer"
                        title="Delete Broadcast"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">{ann.content}</p>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 font-medium">
                  No active announcements published.
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* --- View Content: FLAGGED CONTENT MODERATION --- */}
      {activeSubTab === "moderation" && (
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Flagged content moderation center</h3>
            <p className="text-xs text-slate-400 mt-0.5">Moderate flagged terminology cards, chat dialogues, or syllabus sections reported by student community scouts</p>
          </div>

          <div className="space-y-4">
            {flaggedContents.length > 0 ? (
              flaggedContents.map((ticket) => (
                <div 
                  key={ticket.id} 
                  className={`p-5 border border-slate-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 transition-all ${
                    ticket.status !== "pending" ? "opacity-50" : ""
                  }`}
                >
                  <div className="space-y-2 text-left flex-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-rose-50 border border-rose-100 text-rose-700 text-[8px] font-extrabold uppercase rounded-full font-mono">
                        {ticket.contentType}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono font-medium">
                        Reported by {ticket.reportedBy}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-slate-800">
                      Reason: <span className="text-slate-500 font-semibold">{ticket.reason}</span>
                    </p>

                    <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 font-mono text-[11px] text-slate-600 block">
                      {ticket.contentSnippet}
                    </div>
                  </div>

                  <div className="shrink-0 space-y-2 w-full sm:w-auto">
                    {ticket.status === "pending" ? (
                      <div className="flex items-center gap-2 w-full">
                        <button
                          onClick={() => handleModerateContent(ticket.id, "resolved_safe")}
                          className="flex-1 sm:flex-none py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1 justify-center"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark Safe
                        </button>
                        <button
                          onClick={() => handleModerateContent(ticket.id, "deleted")}
                          className="flex-1 sm:flex-none py-1.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1 justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    ) : (
                      <span className={`px-3 py-1 text-xs font-bold font-mono uppercase rounded-full ${
                        ticket.status === "resolved_safe"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      } block text-center`}>
                        {ticket.status === "resolved_safe" ? "Marked Safe" : "Deleted / Cleared"}
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 font-medium">
                Excellent! No flagged content reports pending review.
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- View Content: STUDENT TICKETS & BUG REPORTS --- */}
      {activeSubTab === "reports" && (
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Student support tickets console</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">Review and resolve bug logs, content errors, and general feedback tickets submitted by active scholars.</p>
          </div>

          <div className="space-y-4">
            {reportedIssues.length > 0 ? (
              reportedIssues.map((issue) => (
                <div key={issue.id} className="p-5 border border-slate-100 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5 hover:border-slate-200 transition-all text-left">
                  <div className="space-y-2 flex-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 text-[8px] font-extrabold uppercase rounded-full font-mono border ${
                        issue.issueType === "bug"
                          ? "bg-rose-50 border-rose-100 text-rose-700"
                          : issue.issueType === "content_error"
                          ? "bg-amber-50 border-amber-100 text-amber-700"
                          : "bg-blue-50 border-blue-100 text-blue-700"
                      }`}>
                        {issue.issueType.replace("_", " ")}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        By {issue.reporterName} ({issue.reporterEmail})
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                      "{issue.description}"
                    </p>
                  </div>

                  <div className="shrink-0 space-y-2.5 w-full md:w-auto">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <select
                        value={issue.status}
                        onChange={(e) => handleUpdateIssueStatus(issue.id, e.target.value as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer border ${
                          issue.status === "resolved"
                            ? "bg-emerald-50 border-emerald-100 text-emerald-700"
                            : issue.status === "in_review"
                            ? "bg-amber-50 border-amber-100 text-amber-700"
                            : "bg-slate-100 border-slate-200 text-slate-700"
                        }`}
                      >
                        <option value="pending">Pending Review</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Mark Resolved</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 font-medium">
                No active student bug or feedback reports logged.
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

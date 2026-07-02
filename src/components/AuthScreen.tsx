import React, { useState } from "react";
import { authService, UserProfile } from "../lib/authService";
import { 
  Mail, 
  Lock, 
  User, 
  Sparkles, 
  ArrowRight, 
  ChevronLeft, 
  ShieldCheck, 
  KeyRound, 
  Eye, 
  EyeOff,
  BookOpen,
  HelpCircle,
  GraduationCap
} from "lucide-react";

interface AuthScreenProps {
  onAuthSuccess: (user: UserProfile) => void;
}

type AuthMode = "signin" | "signup" | "forgot" | "verify-pending";

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null);

  // Validation
  const validateEmail = (e: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  };

  const handleAuthAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "signup" && !displayName.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (mode !== "forgot" && password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);

    try {
      if (mode === "signin") {
        const profile = await authService.signIn(email, password);
        if (!profile.emailVerified && !authService.isFirebaseEnabled()) {
          // If sandbox mode, let's keep them in verify-pending mode to show Email Verification
          setCurrentUserProfile(profile);
          setMode("verify-pending");
        } else {
          onAuthSuccess(profile);
        }
      } else if (mode === "signup") {
        const profile = await authService.signUp(email, password, displayName);
        await authService.sendVerificationEmail();
        setCurrentUserProfile(profile);
        setMode("verify-pending");
        setMessage("Verification email sent! Please check your inbox.");
      } else if (mode === "forgot") {
        await authService.resetPassword(email);
        setMessage("A password reset link has been sent to your email.");
        setTimeout(() => setMode("signin"), 3500);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during authentication.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const profile = await authService.signInWithGoogle();
      onAuthSuccess(profile);
    } catch (err: any) {
      setError(err.message || "Google Sign-In failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateVerification = async () => {
    if (!currentUserProfile) return;
    setLoading(true);
    try {
      // Set as verified inside sandbox fallback or Firebase
      const updatedProfile = await authService.simulateEmailVerification(currentUserProfile.uid);
      setMessage("Email verified successfully! Awarded +50 XP!");
      setTimeout(() => {
        onAuthSuccess(updatedProfile);
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 antialiased" id="auth-screen-frame" style={{ backgroundColor: "#f9f8fc" }}>
      {/* Container Card */}
      <div className="w-full max-w-md bg-white border border-slate-100 rounded-3xl p-8 shadow-sm space-y-6 transition-all duration-300">
        
        {/* Logo / Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl shadow-xs flex items-center justify-center text-white font-extrabold text-xl animate-pulse" style={{ borderColor: "#ffffff", backgroundColor: "#39ccf6" }}>
            B
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 flex items-center justify-center gap-1.5">
              StudyBuddy <span className="text-xs font-bold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full">Auth</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
              Secure Account Portal
            </p>
          </div>
        </div>

        {/* Dynamic Mode Switcher */}
        {mode !== "forgot" && mode !== "verify-pending" && (
          <div className="flex bg-slate-100/60 p-1 rounded-xl border border-slate-200/30">
            <button
              onClick={() => { setMode("signin"); setError(null); }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                mode === "signin"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode("signup"); setError(null); }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                mode === "signup"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {/* Display Status Alerts */}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-600 flex items-start gap-2 animate-fade-in">
            <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs text-emerald-700 flex items-start gap-2 animate-fade-in">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{message}</span>
          </div>
        )}

        {/* MAIN AUTH FORMS */}
        {mode === "verify-pending" ? (
          <div className="space-y-5 text-center animate-fade-in">
            <div className="p-4 bg-indigo-50 rounded-full w-14 h-14 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8 text-indigo-600 animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Email Verification Required</h2>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                We sent a simulation verification link to <strong className="text-slate-800">{email}</strong>. Please confirm verification to secure your study database.
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <button
                onClick={handleSimulateVerification}
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                {loading ? "Confirming..." : "Simulate Link Click & Verify"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              
              <button
                onClick={() => authService.sendVerificationEmail().then(() => setMessage("Resent!"))}
                className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer block mx-auto"
              >
                Resend Verification Code
              </button>
            </div>

            <button
              onClick={() => setMode("signin")}
              className="flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer mx-auto pt-4 border-t border-slate-100 w-full justify-center"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Return to Sign In
            </button>
          </div>
        ) : mode === "forgot" ? (
          <form onSubmit={handleAuthAction} className="space-y-4 animate-fade-in">
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">Forgot Password</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Enter your account email below. We will transmit a secure recovery link.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  required
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs transition-colors flex items-center justify-center gap-1.5 mt-2"
            >
              {loading ? "Sending link..." : "Send Reset link"}
              <KeyRound className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMode("signin")}
              className="flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer mx-auto justify-center pt-2"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleAuthAction} className="space-y-4">
            
            {/* Name Input (Signup mode only) */}
            {mode === "signup" && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                  Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="Alex Carter"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {/* Email Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">
                Student Email
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  required
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1">
              <div className="flex justify-between items-center pl-1 pr-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Password
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:bg-white focus:border-indigo-500 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Main Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold text-xs rounded-full cursor-pointer shadow-xs transition-colors flex items-center justify-center gap-1.5 mt-2"
            >
              {loading ? (
                "Processing Request..."
              ) : mode === "signin" ? (
                <>
                  Access Academic Suite
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Deploy Study Account
                  <Sparkles className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            {/* Google Identity Integration */}
            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-100"></div>
              <span className="flex-shrink mx-3 text-[10px] text-slate-350 font-bold uppercase tracking-wider">
                Or secure partner sync
              </span>
              <div className="flex-grow border-t border-slate-100"></div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 bg-slate-50 border border-slate-150 hover:bg-slate-100/80 text-slate-700 font-semibold text-xs rounded-full cursor-pointer transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.13-5.136 4.13A5.71 5.71 0 0 1 8.24 12.8a5.71 5.71 0 0 1 5.751-5.73c1.55 0 2.96.61 4.02 1.6l3.07-3.07C19.18 3.73 16.79 2.5 14 2.5a9.75 9.75 0 0 0-9.75 9.75A9.75 9.75 0 0 0 14 22c5.39 0 9.75-4.36 9.75-9.75a9.6 9.6 0 0 0-.25-2.2H12.24z"
                />
              </svg>
              Authenticate with Google
            </button>
          </form>
        )}

        {/* Security / Quality Indicator */}
        <div className="text-center text-[10px] text-slate-400 flex items-center justify-center gap-1 pt-2 border-t border-slate-100">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
          <span>Local storage fallback & Firebase Cloud authenticated</span>
        </div>
      </div>
    </div>
  );
}

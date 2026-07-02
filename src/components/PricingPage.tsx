/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { UserProfile } from "../lib/authService";
import { premiumService } from "../lib/premiumService";
import { 
  Sparkles, 
  Check, 
  X, 
  ShieldCheck, 
  Lock, 
  RefreshCw, 
  CreditCard, 
  Smartphone, 
  HelpCircle,
  SmartphoneIcon,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PricingPageProps {
  user: UserProfile;
  onPremiumUnlocked: (updatedProfile: UserProfile) => void;
  onClose?: () => void;
}

export default function PricingPage({ user, onPremiumUnlocked, onClose }: PricingPageProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showSandboxDialog, setShowSandboxDialog] = useState(false);
  const [selectedSandboxMethod, setSelectedSandboxMethod] = useState("UPI / GPay / PhonePe");

  const isAlreadyPremium = premiumService.isPremium(user);

  const handlePurchaseRazorpay = async () => {
    setLoading(true);
    setError(null);
    try {
      await premiumService.purchasePremiumRazorpay(
        user,
        (updatedProfile) => {
          setLoading(false);
          setSuccess(true);
          onPremiumUnlocked(updatedProfile);
        },
        (errMessage) => {
          setLoading(false);
          setError(errMessage);
          // Show sandbox fallback if script failed or keys unavailable
          if (errMessage.includes("sandbox") || errMessage.includes("Razorpay") || errMessage.includes("uninitialized")) {
            setShowSandboxDialog(true);
          }
        }
      );
    } catch (err: any) {
      setLoading(false);
      // Fallback to Sandbox Checkout Modal if Razorpay script is not present or blocked
      setShowSandboxDialog(true);
    }
  };

  const handleSandboxCheckout = async () => {
    setLoading(true);
    setError(null);
    setShowSandboxDialog(false);
    try {
      const updated = await premiumService.simulatePurchaseSandbox(user.uid, selectedSandboxMethod);
      setLoading(false);
      setSuccess(true);
      onPremiumUnlocked(updated);
    } catch (err: any) {
      setLoading(false);
      setError(err.message || "Failed to finalize sandbox purchase.");
    }
  };

  const handleRestorePurchase = async () => {
    setLoading(true);
    setError(null);
    try {
      const updated = await premiumService.restorePurchase(user.uid);
      setLoading(false);
      setSuccess(true);
      onPremiumUnlocked(updated);
      alert("🎉 Welcome back! Your Lifetime Premium status has been successfully verified and restored on this device.");
    } catch (err: any) {
      setLoading(false);
      setError(err.message || "No purchase history found for this account. If you paid using Google Play or iOS, please ensure you are logged in using the exact same email address.");
    }
  };

  // Pricing comparison rows
  const comparisonRows = [
    { name: "AI Tutor Questions", free: "20 per day", premium: "Unlimited", highlight: true },
    { name: "AI Quiz Generator", free: "5 per week", premium: "Unlimited", highlight: true },
    { name: "AI PDF & Notes Summaries", free: false, premium: true },
    { name: "AI Flashcards generator", free: false, premium: true },
    { name: "Voice Study & Voice Tutor", free: false, premium: true },
    { name: "Weakness Revision Planner", free: false, premium: true },
    { name: "Advanced Analytics & Heatmaps", free: false, premium: true },
    { name: "Educational Advertisements", free: "Yes, visual ads", premium: "Ad-free experience", highlight: true },
  ];

  return (
    <div className="relative min-h-[80vh] w-full bg-slate-50 rounded-2xl p-6 md:p-10 border border-slate-100 overflow-hidden" id="premium-upgrade-screen">
      {/* Background radial soft light blobs */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-indigo-200/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-amber-100/30 rounded-full blur-3xl pointer-events-none" />

      {success && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-0 z-50 bg-white flex flex-col items-center justify-center p-8 text-center"
        >
          <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mb-6 text-emerald-500 shadow-md">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">🎉 Congratulations!</h2>
          <p className="text-indigo-600 font-bold mt-2 text-lg">Welcome to AI Study Buddy Lifetime Premium</p>
          
          <div className="max-w-md bg-indigo-50/50 border border-indigo-100/60 rounded-xl p-5 mt-6 text-left text-sm text-slate-600">
            <p className="font-semibold text-slate-800 text-center mb-2">Purchase Verified Successfully</p>
            <div className="space-y-1.5 font-mono text-xs">
              <div><span className="text-slate-400">User ID:</span> {user.uid}</div>
              {user.transactionId && <div><span className="text-slate-400">Transaction ID:</span> {user.transactionId}</div>}
              {user.purchaseDate && <div><span className="text-slate-400">Date:</span> {new Date(user.purchaseDate).toLocaleString()}</div>}
              <div><span className="text-slate-400">Status:</span> Lifetime Access Unlocked</div>
            </div>
          </div>

          <p className="text-slate-500 text-sm mt-6 max-w-sm">
            All premium AI tutoring, PDF summary uploads, flashcards, voice assistants, and analytics dashboards are now permanently unlocked.
          </p>
          <button 
            onClick={onClose}
            className="mt-8 px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-md transition-all cursor-pointer"
          >
            Start Learning Now
          </button>
        </motion.div>
      )}

      {/* Header section */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold uppercase tracking-wider rounded-full shadow-xs mb-4">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-400 animate-pulse" />
          Upgrade Today
        </span>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-900 leading-tight">
          Unlock AI Study Buddy <span className="bg-gradient-to-r from-indigo-600 to-indigo-800 bg-clip-text text-transparent">Lifetime Premium</span>
        </h1>
        <p className="text-sm md:text-base text-slate-500 mt-2 font-medium">
          One payment. Lifetime access. No recurring subscriptions. Pay once, learn forever.
        </p>
      </div>

      {isAlreadyPremium ? (
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 mx-auto mb-4">
            <Sparkles className="w-8 h-8 fill-amber-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">You are a Lifetime Premium Member!</h3>
          <p className="text-sm text-slate-500 mt-2">
            Your premium features are active on this device. Thank you for your support!
          </p>
          <div className="bg-slate-50 p-4 rounded-xl mt-6 text-left text-xs font-mono text-slate-600 space-y-1">
            <div><span className="text-slate-400">Account Type:</span> Lifetime Access</div>
            <div><span className="text-slate-400">Activated On:</span> {user.purchaseDate ? new Date(user.purchaseDate).toLocaleDateString() : "Active"}</div>
            <div><span className="text-slate-400">Transaction ID:</span> {user.transactionId || "N/A"}</div>
            <div><span className="text-slate-400">Gateway:</span> {user.paymentMethod || "Play Store/Verified"}</div>
          </div>
          {onClose && (
            <button 
              onClick={onClose}
              className="mt-6 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Back to Study Companion
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-6xl mx-auto">
          {/* Left Column: Visual Price Card & Payment Options */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-6 md:p-8 relative overflow-hidden flex flex-col justify-between min-h-[440px]">
              {/* Premium Badge */}
              <div className="absolute top-4 right-4 bg-indigo-50 text-indigo-600 font-bold text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider">
                Lifetime Plan
              </div>

              <div>
                <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Single Payment Access</span>
                <h3 className="text-xl font-extrabold text-slate-900 mt-1">Study Buddy Lifetime</h3>
                <p className="text-xs text-slate-500 mt-2">
                  Permanent access to all cutting-edge AI tutoring tools, voice assistants, mock tests, and smart document parsing.
                </p>

                {/* Pricing display */}
                <div className="flex items-baseline gap-2 mt-6">
                  <span className="text-4xl font-black text-slate-900">₹299</span>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">/ One-time fee</span>
                </div>
                <p className="text-[11px] font-semibold text-emerald-600 mt-1 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Save 100% on monthly subscriptions
                </p>

                {/* Highlight Tag */}
                <div className="bg-indigo-50/70 border border-indigo-100 rounded-lg p-3 mt-5">
                  <p className="text-xs text-indigo-900 font-bold leading-relaxed text-center">
                    "Pay once. Learn forever. No monthly fees. No recurring subscriptions."
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-8 space-y-3">
                {error && (
                  <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 text-xs text-rose-600 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  disabled={loading}
                  onClick={handlePurchaseRazorpay}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3.5 px-4 font-bold text-sm tracking-wide shadow-md hover:shadow-indigo-100 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying billing node...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 fill-white" />
                      <span>Unlock Lifetime Premium – ₹299</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between gap-4 mt-4 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                    Secure Payment Gateway
                  </span>
                  <span className="font-semibold text-indigo-600 hover:underline cursor-pointer" onClick={() => setShowSandboxDialog(true)}>
                    UPI / Sandbox Methods
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Restore & Info Cards */}
            <div className="bg-white rounded-xl border border-slate-100 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-3xs">
              <div className="text-center sm:text-left">
                <h4 className="text-xs font-bold text-slate-800">Restore Previous Purchase</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">Purchased on another device? Restore instantly.</p>
              </div>
              <button
                disabled={loading}
                onClick={handleRestorePurchase}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
              >
                Restore Access
              </button>
            </div>
            
            <div className="text-center">
              <span className="text-[10px] text-slate-400 font-medium block">
                🔒 30-Day Refund Policy • No questions asked
              </span>
            </div>
          </div>

          {/* Right Column: Features Comparison Table */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Features Comparison</h3>
              <span className="text-[10px] font-bold text-indigo-600 px-2.5 py-0.5 bg-indigo-50 rounded-full font-mono">Premium comparison</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-5">Features & Limits</th>
                    <th className="py-3 px-5 text-center">Free Version</th>
                    <th className="py-3 px-5 text-center text-indigo-600 bg-indigo-50/30">Lifetime Premium</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {comparisonRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-slate-700">{row.name}</td>
                      <td className="py-3.5 px-5 text-center text-slate-500">
                        {typeof row.free === "string" ? (
                          <span className="font-semibold text-slate-600">{row.free}</span>
                        ) : row.free ? (
                          <Check className="w-4.5 h-4.5 text-emerald-500 mx-auto" />
                        ) : (
                          <X className="w-4.5 h-4.5 text-slate-300 mx-auto" />
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-center text-indigo-700 bg-indigo-50/20 font-bold">
                        {typeof row.premium === "string" ? (
                          <span className="font-black text-indigo-600">{row.premium}</span>
                        ) : row.premium ? (
                          <Check className="w-5 h-5 text-indigo-600 mx-auto stroke-[3px]" />
                        ) : (
                          <X className="w-4.5 h-4.5 text-indigo-300 mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Quick badges under table */}
            <div className="p-5 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center justify-center gap-6">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-semibold">
                <CreditCard className="w-3.5 h-3.5 text-indigo-500" /> Razorpay Secured
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-semibold">
                <Smartphone className="w-3.5 h-3.5 text-indigo-500" /> UPI, Cards, NetBanking
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-semibold">
                <SmartphoneIcon className="w-3.5 h-3.5 text-indigo-500" /> GPay / Apple IAP Support
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sandbox Fallback payment Modal */}
      <AnimatePresence>
        {showSandboxDialog && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full overflow-hidden"
            >
              <div className="bg-indigo-600 p-5 text-white">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-white fill-white" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm tracking-wide">Developer Sandbox billing</h3>
                    <p className="text-[10px] text-indigo-100">AI Study Buddy Mock payment simulator</p>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  In this live development container, standard merchant credentials might run in simulated sandbox mode. Select a mock payment mode to bypass live banking loops and permanently unlock Premium.
                </p>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Select Payment Channel</label>
                  <select 
                    value={selectedSandboxMethod}
                    onChange={(e) => setSelectedSandboxMethod(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="UPI (GPay, PhonePe, Paytm)">UPI (GPay, PhonePe, Paytm)</option>
                    <option value="Credit/Debit Card (Visa, MasterCard)">Credit/Debit Card (Visa, MasterCard)</option>
                    <option value="Net Banking (SBI, HDFC, ICICI)">Net Banking (SBI, HDFC, ICICI)</option>
                    <option value="Google Play Billing (One-Time)">Google Play Billing (One-Time)</option>
                    <option value="Apple App Store IAP (Non-Consumable)">Apple App Store IAP (Non-Consumable)</option>
                  </select>
                </div>

                <div className="bg-indigo-50/50 border border-indigo-100/60 rounded-xl p-3 flex items-start gap-2.5 text-xs text-indigo-900 font-medium">
                  <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                  <span>The sandbox payment will generate a verified transaction record and update the state permanently.</span>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                <button 
                  onClick={() => setShowSandboxDialog(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSandboxCheckout}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                >
                  Unlock Instantly – ₹299
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

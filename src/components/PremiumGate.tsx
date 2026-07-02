/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { UserProfile } from "../lib/authService";
import { premiumService } from "../lib/premiumService";
import { Sparkles, Lock, ShieldCheck, ArrowRight } from "lucide-react";
import { motion } from "motion/react";

interface PremiumGateProps {
  user: UserProfile | null;
  featureName: string;
  featureDescription: string;
  children: React.ReactNode;
}

export default function PremiumGate({ user, featureName, featureDescription, children }: PremiumGateProps) {
  const isUnlocked = premiumService.isPremium(user) || premiumService.isAdmin(user);

  const handleGoToUpgrade = () => {
    window.dispatchEvent(new CustomEvent("navigate_tab", { detail: "premium" }));
  };

  if (isUnlocked) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-[70vh] w-full flex items-center justify-center p-4 overflow-hidden" id={`premium-gate-${featureName.toLowerCase().replace(/\s+/g, "-")}`}>
      {/* Blurred background preview of the wrapped component */}
      <div className="absolute inset-0 select-none pointer-events-none opacity-10 blur-md scale-98 overflow-hidden">
        {children}
      </div>

      {/* Elegant glass-morphism Lock Card */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative z-10 max-w-lg w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-indigo-100/80 dark:border-slate-800 rounded-3xl p-8 shadow-xl text-center"
      >
        {/* Lock visual circle */}
        <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/40 rounded-full flex items-center justify-center text-amber-500 mx-auto mb-5 border border-amber-200/50">
          <Lock className="w-7 h-7" />
        </div>

        {/* Highlight badge */}
        <span className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase tracking-wider rounded-full mb-3">
          <Sparkles className="w-3 h-3 text-amber-500 fill-amber-400" />
          Lifetime Premium Feature
        </span>

        {/* Feature info */}
        <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          Unlock {featureName}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2.5 max-w-md mx-auto leading-relaxed">
          {featureDescription}
        </p>

        {/* Value Proposition bullets */}
        <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl mt-6 text-left space-y-2 max-w-sm mx-auto border border-slate-100/80 dark:border-slate-800">
          <div className="flex items-start gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span className="text-amber-500 mt-0.5">✔</span>
            <span>No recurring plans or hidden charges</span>
          </div>
          <div className="flex items-start gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span className="text-amber-500 mt-0.5">✔</span>
            <span>Unlocks all current and future premium features</span>
          </div>
          <div className="flex items-start gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span className="text-amber-500 mt-0.5">✔</span>
            <span>Full UPI, Cards, GPay, and Stores support</span>
          </div>
        </div>

        {/* Upgrade Call to action */}
        <div className="mt-8 space-y-3.5">
          <button
            onClick={handleGoToUpgrade}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3.5 px-4 font-bold text-sm shadow-md hover:shadow-indigo-100 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Upgrade Now – ₹299 (One-Time)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          
          <p className="text-[10px] text-slate-400 font-medium">
            "Pay once. Learn forever. No monthly fees. No recurring subscriptions."
          </p>
        </div>
      </motion.div>
    </div>
  );
}

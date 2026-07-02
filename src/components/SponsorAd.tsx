/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Sparkles, ExternalLink, Volume2, X } from "lucide-react";

interface SponsorAdProps {
  onGoPremium: () => void;
}

const MOCK_ADS = [
  {
    sponsor: "Google Cloud Academy",
    title: "Learn Cloud Computing Step-by-Step",
    description: "Get certified in Google Cloud. Unlimited lessons, labs, and real-world certification courses.",
    cta: "Start Free Course",
    imageUrl: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&q=80&w=200&h=120"
  },
  {
    sponsor: "O'Reilly Media Bookstore",
    title: "40% Off AI & Coding Books This Week",
    description: "Expand your mind with bestsellers on Machine Learning, React, and Python Architecture. Promo code: STUDYBUDDY",
    cta: "Claim Coupon",
    imageUrl: "https://images.unsplash.com/photo-1513001900722-370f803f498d?auto=format&fit=crop&q=80&w=200&h=120"
  },
  {
    sponsor: "Coursera Student Program",
    title: "Stanford Artificial Intelligence Course",
    description: "Join over 2 million students learning Deep Learning, NLP, and neural networks directly from Stanford professors.",
    cta: "Enroll For ₹0",
    imageUrl: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=200&h=120"
  }
];

export default function SponsorAd({ onGoPremium }: SponsorAdProps) {
  const [currentAdIdx, setCurrentAdIdx] = useState(0);

  useEffect(() => {
    // Cycle ads every 15 seconds
    const interval = setInterval(() => {
      setCurrentAdIdx((prev) => (prev + 1) % MOCK_ADS.length);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const ad = MOCK_ADS[currentAdIdx];

  return (
    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 relative overflow-hidden mt-6 mb-2 flex flex-col md:flex-row items-center justify-between gap-5" id="educational-sponsor-ad">
      {/* Background visual flair */}
      <div className="absolute top-0 right-0 bg-indigo-50/40 text-[9px] font-bold text-indigo-500 uppercase tracking-wider px-2.5 py-1 rounded-bl-xl border-l border-b border-indigo-100/50">
        Sponsored Advertisement
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
        {/* Ad Image Thumbnail */}
        <div className="w-24 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200/60 bg-slate-100 hidden sm:block">
          <img 
            src={ad.imageUrl} 
            alt={ad.sponsor} 
            className="w-full h-full object-cover grayscale-20 hover:grayscale-0 transition-all"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Ad Copy */}
        <div className="text-center md:text-left">
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">{ad.sponsor}</span>
          <h4 className="text-xs font-bold text-slate-800 mt-0.5">{ad.title}</h4>
          <p className="text-[10px] text-slate-500 mt-1 max-w-xl">{ad.description}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0 w-full md:w-auto justify-center">
        <a 
          href="https://google.com" 
          target="_blank" 
          rel="noopener noreferrer"
          className="w-full sm:w-auto text-center px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>{ad.cta}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
        <button 
          onClick={onGoPremium}
          className="w-full sm:w-auto px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Sparkles className="w-3 h-3 text-amber-500 fill-amber-400" />
          <span>Remove Ads (Go Premium)</span>
        </button>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile, authService } from "./authService";

export interface PremiumUsage {
  aiQuestionsToday: number;
  quizzesThisWeek: number;
  lastQuestionResetDate?: string; // YYYY-MM-DD
  lastQuizResetWeek?: string; // YYYY-WW
}

// Utility to get today's date in YYYY-MM-DD
export function getTodayString(): string {
  return new Date().toISOString().split("T")[0];
}

// Utility to get current year and week number (e.g. "2026-W27")
export function getWeekString(): string {
  const date = new Date();
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo}`;
}

export const premiumService = {
  /**
   * Helper to check if a user profile indicates Lifetime Premium status.
   */
  isPremium(user: UserProfile | null): boolean {
    if (!user) return false;
    return user.premiumStatus === "lifetime";
  },

  /**
   * Check if user is an admin (Admins get all features unlocked).
   */
  isAdmin(user: UserProfile | null): boolean {
    if (!user) return false;
    return user.role === "admin";
  },

  /**
   * Checks if user is eligible to ask an AI question.
   * Free limit: 20 per day.
   */
  canAskAIQuestion(user: UserProfile | null): boolean {
    if (!user) return false;
    if (this.isPremium(user) || this.isAdmin(user)) return true;

    const today = getTodayString();
    const countKey = `study_buddy_ai_q_count_${user.uid}_${today}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    return currentCount < 20;
  },

  /**
   * Records that an AI question was asked.
   */
  recordAIQuestion(user: UserProfile | null): void {
    if (!user) return;
    if (this.isPremium(user) || this.isAdmin(user)) return;

    const today = getTodayString();
    const countKey = `study_buddy_ai_q_count_${user.uid}_${today}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    localStorage.setItem(countKey, String(currentCount + 1));
    window.dispatchEvent(new Event("premium_usage_changed"));
  },

  /**
   * Returns remaining AI questions for the day.
   */
  getAIQuestionsRemaining(user: UserProfile | null): number {
    if (!user) return 0;
    if (this.isPremium(user) || this.isAdmin(user)) return 9999; // unlimited placeholder

    const today = getTodayString();
    const countKey = `study_buddy_ai_q_count_${user.uid}_${today}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    return Math.max(0, 20 - currentCount);
  },

  /**
   * Checks if user can generate a quiz.
   * Free limit: 5 per week.
   */
  canGenerateQuiz(user: UserProfile | null): boolean {
    if (!user) return false;
    if (this.isPremium(user) || this.isAdmin(user)) return true;

    const week = getWeekString();
    const countKey = `study_buddy_quiz_count_${user.uid}_${week}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    return currentCount < 5;
  },

  /**
   * Records that a quiz was generated.
   */
  recordQuizGeneration(user: UserProfile | null): void {
    if (!user) return;
    if (this.isPremium(user) || this.isAdmin(user)) return;

    const week = getWeekString();
    const countKey = `study_buddy_quiz_count_${user.uid}_${week}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    localStorage.setItem(countKey, String(currentCount + 1));
    window.dispatchEvent(new Event("premium_usage_changed"));
  },

  /**
   * Returns remaining quizzes for the week.
   */
  getQuizzesRemaining(user: UserProfile | null): number {
    if (!user) return 0;
    if (this.isPremium(user) || this.isAdmin(user)) return 9999; // unlimited placeholder

    const week = getWeekString();
    const countKey = `study_buddy_quiz_count_${user.uid}_${week}`;
    const currentCount = Number(localStorage.getItem(countKey) || "0");
    return Math.max(0, 5 - currentCount);
  },

  /**
   * Triggers Razorpay Checkout integration.
   */
  async purchasePremiumRazorpay(
    user: UserProfile,
    onSuccess: (purchaseDetails: any) => void,
    onError: (err: string) => void
  ): Promise<void> {
    try {
      // 1. Create Order on server
      const response = await fetch("/api/premium/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid, email: user.email }),
      });

      if (!response.ok) {
        throw new Error("Could not create dynamic Razorpay order. Utilizing sandbox mode.");
      }

      const orderData = await response.json();
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "AI Study Buddy",
        description: "One-Time Lifetime Premium Purchase",
        order_id: orderData.orderId,
        handler: async (paymentResponse: any) => {
          try {
            // 2. Verify Payment on server
            const verifyRes = await fetch("/api/premium/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: user.uid,
                razorpayOrderId: paymentResponse.razorpay_order_id,
                razorpayPaymentId: paymentResponse.razorpay_payment_id,
                razorpaySignature: paymentResponse.razorpay_signature,
              }),
            });

            if (!verifyRes.ok) {
              const errBody = await verifyRes.json();
              throw new Error(errBody.error || "Payment verification failed.");
            }

            const activeProfile = await verifyRes.json();
            onSuccess(activeProfile);
          } catch (verifyErr: any) {
            onError(verifyErr.message || "Failed to verify transaction.");
          }
        },
        prefill: {
          name: user.displayName,
          email: user.email,
        },
        theme: {
          color: "#4f46e5",
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", (failedRes: any) => {
        onError(failedRes.error.description || "Payment failed.");
      });
      rzp.open();
    } catch (err: any) {
      console.warn("Direct Razorpay failed/uninitialized, running local sandbox flow:", err.message);
      // Fallback sandbox payment triggering logic
      throw err; // bubble up so component can render visual payment mockup dialog gracefully
    }
  },

  /**
   * Direct sandbox payment simulator for offline/dev configurations.
   */
  async simulatePurchaseSandbox(
    userId: string,
    paymentMethod: string = "UPI / Razorpay Sandbox"
  ): Promise<UserProfile> {
    const response = await fetch("/api/premium/simulate-purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, paymentMethod }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "Failed sandbox purchase.");
    }

    return await response.json();
  },

  /**
   * Restore previous purchase status.
   */
  async restorePurchase(userId: string): Promise<UserProfile> {
    const response = await fetch(`/api/premium/restore-purchase?userId=${userId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "Restore purchase failed.");
    }

    return await response.json();
  }
};

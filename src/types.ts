/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StudyTask {
  id: string;
  title: string;
  completed: boolean;
  notes?: string;
  scheduledDate?: string; // YYYY-MM-DD
}

export interface Milestone {
  id: string;
  title: string;
  duration: string;
  topics: string[];
  tasks: StudyTask[];
  completed: boolean;
}

export interface StudyPlan {
  id: string;
  title: string;
  subject: string;
  targetDate: string;
  dailyHours: number;
  currentProgress: number; // 0 to 100
  milestones: Milestone[];
  createdAt: string;
}

export type ExplanationLevel = 'child' | 'analogy' | 'visual' | 'deepdive';

export interface ConceptExplanation {
  topic: string;
  level: ExplanationLevel;
  explanationText: string;
  keyTakeaways: string[];
  analogies: string[];
  suggestedReviewQuestions: string[];
}

export type QuestionType = 'multiple-choice' | 'true-false' | 'fill-blanks' | 'short-answer' | 'long-answer' | 'match-following';

export interface QuizQuestion {
  id: string;
  text: string;
  type: QuestionType;
  options?: string[]; // Only for multiple-choice, true-false
  pairs?: Array<{ left: string; right: string }>; // Only for match-following
  correctAnswer: string;
  explanation: string;
  userAnswer?: string;
  isCorrect?: boolean;
}

export interface Quiz {
  id: string;
  title: string;
  questions: QuizQuestion[];
  score?: number; // percentage
  takenAt?: string;
  completed: boolean;
  suggestedRevisionTopics?: string[];
  correctCount?: number;
  wrongCount?: number;
}

export interface StudySessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutesStudied: number;
  tasksCompleted: number;
  quizzesTaken: number;
  averageScore?: number;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint?: string;
  learned: boolean;
  favorite: boolean;
  lastReviewed?: string; // YYYY-MM-DD
  leitnerBox?: number; // 1 to 5 for spaced repetition review schedules
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  cards: Flashcard[];
  createdAt: string;
}

export type GoalType = "daily" | "weekly" | "monthly";
export type GoalMetric = "minutes" | "tasks" | "quizzes" | "general";

export interface StudentGoal {
  id: string;
  type: GoalType;
  title: string;
  metric: GoalMetric;
  targetValue: number;
  currentValue: number;
  completed: boolean;
  dueDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface Exam {
  id: string;
  subject: string;
  title: string;
  date: string;
}



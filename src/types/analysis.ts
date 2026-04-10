import type { LinkedInContext } from "../utils/context";
import type { JobContent } from "./job";
import type { ProfileContent } from "./profile";

export interface PostContent {
	text: string;
	images: ImageData[];
	hashtags: string[];
	emojis: string[];
}

export interface ImageData {
	url: string;
	alt: string | null;
	hasAlt: boolean;
	dataUrl?: string;
}

export interface ContrastResult {
	ratio: number;
	wcagAA: boolean;
	wcagAAA: boolean;
	passesText: boolean;
	passesLargeText: boolean;
}

export interface ImageAnalysis {
	url: string;
	hasAlt: boolean;
	altText: string | null;
	extractedText: string | null;
	contrast: ContrastResult | null;
	error?: string;
}

export interface ReadabilityResult {
	score: number;
	level: "Facile" | "Moyen" | "Difficile";
	wordCount: number;
	sentenceCount: number;
}

export interface Issue {
	type: "contrast" | "alt-text" | "readability" | "emojis" | "hashtags";
	severity: "high" | "medium" | "low";
	message: string;
	element?: string;
}

export type ContentScriptResponse =
	| {
			success: true;
			context: LinkedInContext;
			content: PostContent | JobContent | ProfileContent;
	  }
	| {
			success: false;
			error: string;
			context?: LinkedInContext;
	  };

export interface AnalysisReport {
	score: number; // 0-100
	grade: "Excellent" | "Bon" | "À améliorer" | "Problématique";
	issues: Issue[];
	suggestions: string[];
	details: {
		images: ImageAnalysis[];
		readability: ReadabilityResult;
		emojiCount: number;
		hashtagCount: number;
		hashtagsAtEnd: boolean;
	};
}

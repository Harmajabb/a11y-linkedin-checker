// Types pour l'analyse des profils LinkedIn

import type { ImageAnalysis, Issue, ReadabilityResult } from "./analysis";

export interface ProfileContent {
	name: string;
	headline: string;
	about: string;
	profileImage?: {
		url: string;
		alt: string | null;
		hasAlt: boolean;
	};
	bannerImage?: {
		url: string;
		alt: string | null;
		hasAlt: boolean;
	};
	experiences: Array<{
		title: string;
		company: string;
		description: string;
	}>;
}

export interface ProfileAnalysisReport {
	score: number; // 0-100
	grade: "Excellent" | "Bon" | "À améliorer" | "Problématique";
	issues: Issue[];
	suggestions: string[];
	details: {
		profileImage: ImageAnalysis | null;
		bannerImage: ImageAnalysis | null;
		headlineQuality: {
			score: number;
			length: number;
			hasKeywords: boolean;
			isClear: boolean;
		};
		aboutReadability: ReadabilityResult;
		experiencesQuality: {
			score: number;
			hasQuantifiableResults: boolean;
			averageDescriptionLength: number;
		};
	};
}

// Types pour l'analyse des offres d'emploi LinkedIn

import type { BiasDetection } from "../utils/inclusiveLanguage";
import type { ImageAnalysis, Issue, ReadabilityResult } from "./analysis";

export interface JobContent {
	title: string;
	company: string;
	description: string;
	requirements: string;
	images: Array<{
		url: string;
		alt: string | null;
		hasAlt: boolean;
	}>;
	location?: string;
	employmentType?: string;
}

export interface JobAnalysisReport {
	score: number; // 0-100
	grade: "Excellent" | "Bon" | "À améliorer" | "Problématique";
	issues: Issue[];
	suggestions: string[];
	details: {
		images: ImageAnalysis[];
		readability: ReadabilityResult;
		biasDetection: BiasDetection;
		structureScore: number; // 0-100
		inclusivityScore: number; // 0-100
		clarityScore: number; // 0-100
	};
}

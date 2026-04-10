// Calcul du score global d'accessibilité et génération du rapport

import type {
	AnalysisReport,
	ImageAnalysis,
	Issue,
	ReadabilityResult,
} from "../types/analysis";

interface ScoringInput {
	images: ImageAnalysis[];
	readability: ReadabilityResult;
	emojiCount: number;
	hashtagCount: number;
	hashtagsAtEnd: boolean;
}

// Calcule le score global et génère le rapport d'analyse

export function calculateScore(input: ScoringInput): AnalysisReport {
	let score = 100;
	const issues: Issue[] = [];
	const suggestions: string[] = [];

	// 1. ANALYSE IMAGES (40 points max)
	const imageIssues = analyzeImageIssues(input.images);
	score -= imageIssues.deduction;
	issues.push(...imageIssues.issues);
	suggestions.push(...imageIssues.suggestions);

	// 2. ANALYSE TEXTE ALTERNATIF (30 points)
	const altTextIssues = analyzeAltTextIssues(input.images);
	score -= altTextIssues.deduction;
	issues.push(...altTextIssues.issues);
	suggestions.push(...altTextIssues.suggestions);

	// 3. ANALYSE LISIBILITÉ (20 points)
	const readabilityIssues = analyzeReadabilityIssues(input.readability);
	score -= readabilityIssues.deduction;
	issues.push(...readabilityIssues.issues);
	suggestions.push(...readabilityIssues.suggestions);

	// 4. ANALYSE EMOJIS/HASHTAGS (10 points)
	const structureIssues = analyzeStructureIssues(
		input.emojiCount,
		input.hashtagCount,
		input.hashtagsAtEnd,
	);
	score -= structureIssues.deduction;
	issues.push(...structureIssues.issues);
	suggestions.push(...structureIssues.suggestions);

	// Normaliser le score
	score = Math.max(0, Math.min(100, Math.round(score)));

	// Déterminer le grade
	const grade: AnalysisReport["grade"] =
		score >= 80
			? "Excellent"
			: score >= 60
				? "Bon"
				: score >= 40
					? "À améliorer"
					: "Problématique";

	return {
		score,
		grade,
		issues,
		suggestions,
		details: {
			images: input.images,
			readability: input.readability,
			emojiCount: input.emojiCount,
			hashtagCount: input.hashtagCount,
			hashtagsAtEnd: input.hashtagsAtEnd,
		},
	};
}

//Analyse les problèmes de contraste dans les images

function analyzeImageIssues(images: ImageAnalysis[]) {
	let deduction = 0;
	const issues: Issue[] = [];
	const suggestions: string[] = [];

	for (const img of images) {
		if (img.error) {
			issues.push({
				type: "contrast",
				severity: "low",
				message: `Impossible d'analyser l'image`,
				element: img.url,
			});
			continue;
		}

		if (img.extractedText && img.contrast) {
			if (!img.contrast.wcagAA) {
				deduction += 15;
				issues.push({
					type: "contrast",
					severity: "high",
					message: `Contraste insuffisant dans l'image (ratio: ${img.contrast.ratio}:1, minimum requis: 4.5:1)`,
					element: img.url,
				});
				suggestions.push(
					`Améliorer le contraste du texte dans l'image (minimum 4.5:1 pour WCAG AA)`,
				);
			} else if (!img.contrast.wcagAAA) {
				deduction += 5;
				issues.push({
					type: "contrast",
					severity: "medium",
					message: `Contraste acceptable mais non optimal (ratio: ${img.contrast.ratio}:1)`,
					element: img.url,
				});
				suggestions.push(
					`Pour une accessibilité maximale, viser un contraste de 7:1 (WCAG AAA)`,
				);
			}
		}
	}

	return { deduction, issues, suggestions };
}

// Analyse les problèmes de texte alternatif

function analyzeAltTextIssues(images: ImageAnalysis[]) {
	let deduction = 0;
	const issues: Issue[] = [];
	const suggestions: string[] = [];

	const imagesWithoutAlt = images.filter((img) => !img.hasAlt);

	if (imagesWithoutAlt.length > 0) {
		deduction += imagesWithoutAlt.length * 15; // 15 points par image sans alt
		issues.push({
			type: "alt-text",
			severity: "high",
			message: `${imagesWithoutAlt.length} image(s) sans texte alternatif`,
		});
		suggestions.push(
			`Ajouter des descriptions alternatives pour toutes les images (crucial pour lecteurs d'écran)`,
		);
	}

	return { deduction, issues, suggestions };
}

// Analyse les problèmes de lisibilité

function analyzeReadabilityIssues(readability: ReadabilityResult) {
	let deduction = 0;
	const issues: Issue[] = [];
	const suggestions: string[] = [];

	if (readability.level === "Difficile") {
		deduction += 15;
		issues.push({
			type: "readability",
			severity: "high",
			message: `Texte difficile à lire (score: ${readability.score}/100)`,
		});
		suggestions.push(
			`Simplifier le texte : phrases plus courtes, vocabulaire plus accessible`,
		);
	} else if (readability.level === "Moyen") {
		deduction += 5;
		issues.push({
			type: "readability",
			severity: "medium",
			message: `Lisibilité moyenne (score: ${readability.score}/100)`,
		});
		suggestions.push(
			`Considérer simplifier certaines phrases longues ou complexes`,
		);
	}

	return { deduction, issues, suggestions };
}

// Analyse les problèmes de structure (emojis, hashtags)

function analyzeStructureIssues(
	emojiCount: number,
	hashtagCount: number,
	hashtagsAtEnd: boolean,
) {
	let deduction = 0;
	const issues: Issue[] = [];
	const suggestions: string[] = [];

	// Emojis excessifs
	if (emojiCount > 10) {
		deduction += 5;
		issues.push({
			type: "emojis",
			severity: "medium",
			message: `Trop d'emojis (${emojiCount}) perturbent les lecteurs d'écran`,
		});
		suggestions.push(
			`Limiter à 5-10 emojis maximum pour une meilleure accessibilité`,
		);
	} else if (emojiCount > 5) {
		deduction += 2;
		issues.push({
			type: "emojis",
			severity: "low",
			message: `Nombre élevé d'emojis (${emojiCount})`,
		});
	}

	// Hashtags mal positionnés
	if (hashtagCount > 0 && !hashtagsAtEnd) {
		deduction += 3;
		issues.push({
			type: "hashtags",
			severity: "low",
			message: `Hashtags dispersés dans le texte (perturbent la lecture)`,
		});
		suggestions.push(
			`Regrouper les hashtags en fin de post pour une meilleure lisibilité`,
		);
	}

	return { deduction, issues, suggestions };
}

// Génère un résumé textuel du rapport

export function generateReportSummary(report: AnalysisReport): string {
	const lines: string[] = [];

	lines.push(`Score d'accessibilité : ${report.score}/100 (${report.grade})`);
	lines.push("");

	if (report.issues.length > 0) {
		lines.push("Problèmes détectés :");
		report.issues.forEach((issue) => {
			const icon =
				issue.severity === "high"
					? "[Critique]"
					: issue.severity === "medium"
						? "[Moyen]"
						: "[Mineur]";
			lines.push(`${icon} ${issue.message}`);
		});
		lines.push("");
	}

	if (report.suggestions.length > 0) {
		lines.push("Suggestions :");
		report.suggestions.forEach((suggestion, i) => {
			lines.push(`${i + 1}. ${suggestion}`);
		});
	}

	return lines.join("\n");
}

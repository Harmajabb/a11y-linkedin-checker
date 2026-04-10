// Calcul de la lisibilité du texte (indice Flesch adapté français)

import type { ReadabilityResult } from "../types/analysis";

// Dictionnaires de termes problématiques pour la détection de biais
// Compte le nombre de syllabes dans un mot français (approximation)

function countSyllables(word: string): number {
	word = word.toLowerCase();

	// Supprimer la ponctuation
	word = word.replace(/[^a-zàâäéèêëïîôùûüÿæœç]/g, "");

	if (word.length === 0) return 0;

	// Voyelles françaises
	const vowels = /[aeiouyàâäéèêëïîôùûüÿ]/g;
	const matches = word.match(vowels);

	if (!matches) return 1;

	let count = matches.length;

	// Ajustements pour le français
	// "eau", "au", "eu", "ou", "oi" = 1 syllabe
	const diphthongs = /(eau|au|eu|ou|oi|ai|ei)/g;
	const diphthongMatches = word.match(diphthongs);
	if (diphthongMatches) {
		count -= diphthongMatches.length;
	}

	// 'e' final muet ne compte pas
	if (word.endsWith("e") || word.endsWith("es")) {
		count--;
	}

	return Math.max(count, 1);
}

// Compte les syllabes totales dans un texte

function countTotalSyllables(text: string): number {
	const words = text.split(/\s+/).filter((w) => w.length > 0);
	return words.reduce((sum, word) => sum + countSyllables(word), 0);
}

// Calcule le score de lisibilité (indice Flesch adapté français)
// Score 100 = très facile, 0 = très difficile

export function calculateReadability(text: string): ReadabilityResult {
	// Nettoyer le texte
	const cleanText = text
		.replace(/[\u{1F600}-\u{1F64F}]/gu, "") // Supprimer emojis
		.replace(/#\w+/g, "") // Supprimer hashtags
		.trim();

	// Compter phrases (approximation)
	const sentences = cleanText
		.split(/[.!?]+/)
		.filter((s) => s.trim().length > 0);
	const sentenceCount = Math.max(sentences.length, 1);

	// Compter mots
	const words = cleanText.split(/\s+/).filter((w) => w.length > 0);
	const wordCount = words.length;

	if (wordCount === 0) {
		return {
			score: 0,
			level: "Difficile",
			wordCount: 0,
			sentenceCount: 0,
		};
	}

	// Compter syllabes
	const syllables = countTotalSyllables(cleanText);

	// Formule Flesch adaptée français
	// Score = 207 - 1.015 × (mots/phrases) - 73.6 × (syllabes/mots)
	const avgWordsPerSentence = wordCount / sentenceCount;
	const avgSyllablesPerWord = syllables / wordCount;

	let score = 207 - 1.015 * avgWordsPerSentence - 73.6 * avgSyllablesPerWord;

	// Normaliser entre 0-100
	score = Math.max(0, Math.min(100, score));

	// Déterminer le niveau
	let level: "Facile" | "Moyen" | "Difficile";
	if (score >= 60) {
		level = "Facile";
	} else if (score >= 30) {
		level = "Moyen";
	} else {
		level = "Difficile";
	}

	return {
		score: Math.round(score),
		level,
		wordCount,
		sentenceCount,
	};
}

// Compte les emojis dans un texte

export function countEmojis(text: string): number {
	const emojiRegex =
		/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
	const matches = text.match(emojiRegex);
	return matches ? matches.length : 0;
}

// Extrait les hashtags d'un texte

export function extractHashtags(text: string): string[] {
	const hashtagRegex = /#[\p{L}\p{N}_]+/gu;
	const matches = text.match(hashtagRegex);
	return matches || [];
}

// Vérifie si les hashtags sont majoritairement en fin de texte

export function areHashtagsAtEnd(text: string): boolean {
	const hashtags = extractHashtags(text);
	if (hashtags.length === 0) return true; // Pas de hashtags = OK

	// Trouver la position du premier hashtag
	const firstHashtagIndex = text.indexOf(hashtags[0]);

	// Compter les caractères après le premier hashtag
	const textAfterFirstHashtag = text.substring(firstHashtagIndex);

	// Si >80% du texte avec hashtags est après le premier hashtag, c'est OK
	const ratio = textAfterFirstHashtag.length / text.length;

	return ratio >= 0.8;
}

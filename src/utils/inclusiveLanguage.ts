// Détection langage inclusif et biais genrés

export interface BiasDetection {
	found: boolean;
	issues: BiasIssue[];
	score: number; // 0-100, 100 = parfaitement inclusif
}

export interface BiasIssue {
	type: "gendered" | "discriminatory" | "ableist" | "ageist";
	severity: "high" | "medium" | "low";
	text: string;
	suggestion: string;
	position?: number;
}

// Termes genrés à éviter
const genderedTerms: Record<string, string> = {
	homme: "personne",
	femme: "personne",
	il: "la personne",
	elle: "la personne",
	commercial: "commercial·e",
	développeur: "développeur·se",
	chef: "responsable",
	ninja: "expert·e",
	rockstar: "talent",
	guru: "spécialiste",
};

// Termes capacitistes à éviter
const ableistTerms: Record<string, string> = {
	"aveugle à": "ne tient pas compte de",
	"sourd à": "insensible à",
	"handicapé par": "limité par",
	boiteux: "insuffisant",
};

// Termes âgistes
const ageistTerms: string[] = [
	"jeune",
	"dynamique",
	"natif digital",
	"digital native",
	"énergique",
	"junior",
	"senior",
];

// Expressions discriminatoires
const discriminatoryPhrases: string[] = [
	"homme/femme",
	"H/F",
	"bac+",
	"grande école",
	"de préférence",
	"idéalement",
];

// Analyse le texte pour détecter les biais

export function detectBias(text: string): BiasDetection {
	const issues: BiasIssue[] = [];
	const lowerText = text.toLowerCase();

	// 1. Détecter termes genrés
	Object.entries(genderedTerms).forEach(([term, suggestion]) => {
		const regex = new RegExp(`\\b${term}\\b`, "gi");
		const matches = text.match(regex);

		if (matches) {
			matches.forEach(() => {
				issues.push({
					type: "gendered",
					severity: "medium",
					text: term,
					suggestion: `Utiliser "${suggestion}" au lieu de "${term}"`,
				});
			});
		}
	});

	// 2. Détecter termes capacitistes
	Object.entries(ableistTerms).forEach(([term, suggestion]) => {
		if (lowerText.includes(term.toLowerCase())) {
			issues.push({
				type: "ableist",
				severity: "high",
				text: term,
				suggestion: `Utiliser "${suggestion}" au lieu de "${term}"`,
			});
		}
	});

	// 3. Détecter âgisme
	ageistTerms.forEach((term) => {
		if (lowerText.includes(term.toLowerCase())) {
			issues.push({
				type: "ageist",
				severity: "medium",
				text: term,
				suggestion: `Éviter "${term}" qui peut exclure certaines tranches d'âge`,
			});
		}
	});

	// 4. Détecter expressions discriminatoires
	discriminatoryPhrases.forEach((phrase) => {
		if (lowerText.includes(phrase.toLowerCase())) {
			issues.push({
				type: "discriminatory",
				severity:
					phrase === "H/F" || phrase === "homme/femme" ? "high" : "medium",
				text: phrase,
				suggestion:
					phrase === "H/F" || phrase === "homme/femme"
						? "Ne pas spécifier le genre - c'est discriminatoire"
						: `Éviter "${phrase}" qui peut être excluant`,
			});
		}
	});

	// Calcul du score (100 = aucun problème)
	const score = Math.max(0, 100 - issues.length * 10);

	return {
		found: issues.length > 0,
		issues,
		score,
	};
}

// Vérifie si le texte utilise un langage clair et simple

export function checkClarityRequirements(text: string): {
	hasMustHave: boolean;
	hasNiceToHave: boolean;
	isWellStructured: boolean;
	suggestions: string[];
} {
	const lowerText = text.toLowerCase();
	const suggestions: string[] = [];

	// Détection structure exigences
	const hasMustHave =
		lowerText.includes("requis") ||
		lowerText.includes("obligatoire") ||
		lowerText.includes("indispensable") ||
		lowerText.includes("impératif");

	const hasNiceToHave =
		lowerText.includes("souhaité") ||
		lowerText.includes("apprécié") ||
		lowerText.includes("un plus") ||
		lowerText.includes("idéalement");

	const isWellStructured = hasMustHave && hasNiceToHave;

	if (!hasMustHave) {
		suggestions.push("Préciser clairement les compétences OBLIGATOIRES");
	}

	if (!hasNiceToHave) {
		suggestions.push(
			"Distinguer les compétences souhaitables des obligatoires",
		);
	}

	// Vérifier longueur liste exigences
	const bulletPoints = (text.match(/[•\-*]\s/g) || []).length;
	if (bulletPoints > 15) {
		suggestions.push(
			`Trop d'exigences listées (${bulletPoints}). Limiter à 10-12 max.`,
		);
	}

	return {
		hasMustHave,
		hasNiceToHave,
		isWellStructured,
		suggestions,
	};
}

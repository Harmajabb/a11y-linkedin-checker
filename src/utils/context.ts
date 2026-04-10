// Détection du contexte LinkedIn pour adapter l'analyse

export type LinkedInContext =
	| "post"
	| "job"
	| "profile"
	| "company"
	| "unknown";

export interface ContextInfo {
	type: LinkedInContext;
	url: string;
	title?: string;
}

// Détecte le type de page LinkedIn

export function detectContext(url: string): LinkedInContext {
	// Offres d'emploi
	if (url.includes("/jobs/view/") || url.includes("/jobs/collections/")) {
		return "job";
	}

	// Profil utilisateur
	if (url.includes("/in/") && !url.includes("/posts/")) {
		return "profile";
	}

	// Page entreprise
	if (url.includes("/company/")) {
		return "company";
	}

	// Post (feed ou post détail)
	if (
		url.includes("/feed/") ||
		url.includes("/posts/") ||
		url.includes("/activity/")
	) {
		return "post";
	}

	// Page d'accueil feed
	if (
		url === "https://www.linkedin.com/" ||
		url === "https://www.linkedin.com/feed/"
	) {
		return "post";
	}

	return "unknown";
}

//Retourne un label lisible pour le contexte

export function getContextLabel(context: LinkedInContext): string {
	switch (context) {
		case "post":
			return "Post LinkedIn";
		case "job":
			return "Offre d'emploi";
		case "profile":
			return "Profil utilisateur";
		case "company":
			return "Page entreprise";
		default:
			return "Contenu LinkedIn";
	}
}

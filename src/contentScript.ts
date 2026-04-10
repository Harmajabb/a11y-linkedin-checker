// Content script multi-contexte pour LinkedIn

import { detectContext, type LinkedInContext } from "./utils/context";
import { log, logError, logWarn } from "./utils/logger";

declare global {
	interface Window {
		__linkedinA11yInjected?: boolean;
	}
}

interface ImageEntry {
	url: string;
	alt: string | null;
	hasAlt: boolean;
	dataUrl?: string;
}

interface PostContent {
	text: string;
	images: ImageEntry[];
	hashtags: string[];
	emojis: string[];
}

interface JobContent {
	title: string;
	company: string;
	description: string;
	requirements: string;
	images: ImageEntry[];
	location?: string;
	employmentType?: string;
}

interface ProfileContent {
	name: string;
	headline: string;
	about: string;
	profileImage?: ImageEntry;
	bannerImage?: ImageEntry;
	experiences: Array<{ title: string; company: string; description: string }>;
}

// Récupère une image depuis le contexte LinkedIn et la convertit en data URL base64
async function fetchImageAsDataUrl(url: string): Promise<string | null> {
	try {
		const response = await fetch(url, { credentials: "include" });
		if (!response.ok) return null;
		const blob = await response.blob();
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onloadend = () => resolve(reader.result as string);
			reader.onerror = () => resolve(null);
			reader.readAsDataURL(blob);
		});
	} catch {
		return null;
	}
}

/**
 * Extrait le contenu d'un POST LinkedIn
 */
async function extractPostContent(): Promise<PostContent | null> {
	log("[LinkedIn A11Y] Extracting POST content");

	const selectors = [
		"div.feed-shared-update-v2__description",
		"div.update-components-text",
		"div.feed-shared-text",
	];

	let postTextBlock: Element | null = null;

	for (const selector of selectors) {
		const elements = document.querySelectorAll(selector);
		if (elements.length > 0) {
			for (const el of Array.from(elements)) {
				const rect = el.getBoundingClientRect();
				if (rect.top >= 0 && rect.top <= window.innerHeight) {
					postTextBlock = el;
					break;
				}
			}
			if (postTextBlock) break;
			if (!postTextBlock) postTextBlock = elements[0];
		}
	}

	if (!postTextBlock) {
		logWarn("[LinkedIn A11Y] Post text block not found");
		return null;
	}

	const MAX_TEXT_LENGTH = 10000;
	const text =
		(postTextBlock as HTMLElement).innerText?.trim().substring(0, MAX_TEXT_LENGTH) || "";

	const postContainer =
		postTextBlock.closest("div.feed-shared-update-v2") ||
		postTextBlock.closest("article") ||
		document.body;

	const imageElements = Array.from(
		postContainer.querySelectorAll("img"),
	).filter((img) => {
		const src = img.src || "";
		const width = img.naturalWidth || img.width;
		const height = img.naturalHeight || img.height;
		return (
			!src.includes("/icon/") &&
			!src.includes("/profile-") &&
			!src.includes("avatar") &&
			width > 100 &&
			height > 100
		);
	});

	const images = await Promise.all(
		imageElements.map(async (img) => ({
			url: img.src,
			alt: img.alt || null,
			hasAlt: !!img.alt && img.alt.trim() !== "",
			dataUrl: (await fetchImageAsDataUrl(img.src)) ?? undefined,
		})),
	);

	const hashtagRegex = /#[\p{L}\p{N}_]+/gu;
	const hashtags = text.match(hashtagRegex) || [];

	const emojiRegex = /[\u{1F600}-\u{1F64F}]/gu;
	const emojis = text.match(emojiRegex) || [];

	return { text, images, hashtags, emojis };
}

//Extrait le contenu d'une OFFRE D'EMPLOI LinkedIn

async function extractJobContent(): Promise<JobContent | null> {
	log("[LinkedIn A11Y] Extracting JOB content");

	// Titre du poste
	const titleEl = document.querySelector(
		".job-details-jobs-unified-top-card__job-title",
	);
	const title = titleEl?.textContent?.trim() || "";

	// Entreprise
	const companyEl = document.querySelector(
		".job-details-jobs-unified-top-card__company-name",
	);
	const company = companyEl?.textContent?.trim() || "";

	// Description complète
	const descEl = document.querySelector(".jobs-description__content");
	const description = descEl?.textContent?.trim() || "";

	// Essayer de séparer description et exigences
	let requirements = "";
	const requirementsKeywords = [
		"qualifications",
		"requirements",
		"profil recherché",
		"compétences",
	];

	const descLower = description.toLowerCase();
	for (const keyword of requirementsKeywords) {
		const index = descLower.indexOf(keyword);
		if (index !== -1) {
			requirements = description.substring(index);
			break;
		}
	}

	// Localisation
	const locationEl = document.querySelector(
		".job-details-jobs-unified-top-card__bullet",
	);
	const location = locationEl?.textContent?.trim() || undefined;

	// Type d'emploi
	const typeEl = document.querySelector(
		".job-details-jobs-unified-top-card__job-insight",
	);
	const employmentType = typeEl?.textContent?.trim() || undefined;

	// Images
	const imageElements = Array.from(
		document.querySelectorAll(
			".jobs-company__logo, .jobs-details-top-card__logo-image",
		),
	);
	const images = await Promise.all(
		imageElements.map(async (img: Element) => {
			const imgEl = img as HTMLImageElement;
			return {
				url: imgEl.src,
				alt: imgEl.alt || null,
				hasAlt: !!imgEl.alt && imgEl.alt.trim() !== "",
				dataUrl: (await fetchImageAsDataUrl(imgEl.src)) ?? undefined,
			};
		}),
	);

	if (!title && !description) {
		logWarn("[LinkedIn A11Y] Job content not found");
		return null;
	}

	return {
		title,
		company,
		description,
		requirements,
		images,
		location,
		employmentType,
	};
}

// Extrait le contenu d'un PROFIL LinkedIn

async function extractProfileContent(): Promise<ProfileContent | null> {
	log("[LinkedIn A11Y] Extracting PROFILE content");

	// Nom
	const nameEl = document.querySelector("h1.text-heading-xlarge");
	const name = nameEl?.textContent?.trim() || "";

	// Titre professionnel (headline)
	const headlineEl = document.querySelector(".text-body-medium.break-words");
	const headline = headlineEl?.textContent?.trim() || "";

	// Section "À propos"
	const aboutEl = document.querySelector("#about + * .inline-show-more-text");
	const about = aboutEl?.textContent?.trim() || "";

	// Photo de profil
	const profileImgEl = document.querySelector(
		"img.pv-top-card-profile-picture__image",
	) as HTMLImageElement;
	const profileImage = profileImgEl
		? {
				url: profileImgEl.src,
				alt: profileImgEl.alt || null,
				hasAlt: !!profileImgEl.alt && profileImgEl.alt.trim() !== "",
				dataUrl: (await fetchImageAsDataUrl(profileImgEl.src)) ?? undefined,
			}
		: undefined;

	// Bannière
	const bannerImgEl = document.querySelector(
		"img.profile-background-image__image",
	) as HTMLImageElement;
	const bannerImage = bannerImgEl
		? {
				url: bannerImgEl.src,
				alt: bannerImgEl.alt || null,
				hasAlt: !!bannerImgEl.alt && bannerImgEl.alt.trim() !== "",
				dataUrl: (await fetchImageAsDataUrl(bannerImgEl.src)) ?? undefined,
			}
		: undefined;

	// Expériences
	const experienceEls = document.querySelectorAll(
		".pvs-list__item--line-separated",
	);
	const experiences = Array.from(experienceEls)
		.slice(0, 3)
		.map((el) => {
			const titleEl = el.querySelector(".mr1.hoverable-link-text");
			const companyEl = el.querySelector(".t-14.t-normal");
			const descEl = el.querySelector(".inline-show-more-text");

			return {
				title: titleEl?.textContent?.trim() || "",
				company: companyEl?.textContent?.trim() || "",
				description: descEl?.textContent?.trim() || "",
			};
		});

	if (!name && !headline) {
		logWarn("[LinkedIn A11Y] Profile content not found");
		return null;
	}

	return {
		name,
		headline,
		about,
		profileImage,
		bannerImage,
		experiences,
	};
}

// Écoute les messages
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	// Vérifier que le message provient de cette extension uniquement
	if (sender.id !== chrome.runtime.id) {
		return false;
	}

	if (msg?.type === "GET_LINKEDIN_CONTENT") {
		(async () => {
			try {
				const context: LinkedInContext = detectContext(location.href);
				let content = null;

				switch (context) {
					case "post":
						content = await extractPostContent();
						break;
					case "job":
						content = await extractJobContent();
						break;
					case "profile":
						content = await extractProfileContent();
						break;
					default:
						sendResponse({
							success: false,
							error: "Type de page non supporté",
							context,
						});
						return;
				}

				if (!content) {
					sendResponse({
						success: false,
						error: "Contenu non détecté",
						context,
					});
					return;
				}

				sendResponse({
					success: true,
					context,
					content,
				});
			} catch (error) {
				logError("[LinkedIn A11Y] Error:", error);
				sendResponse({
					success: false,
					error: "Erreur interne",
				});
			}
		})();

		return true; // réponse asynchrone
	}

	return false;
});

log("[LinkedIn A11Y] Content script loaded:", location.href);

// Marquer comme injecté
if (!window.__linkedinA11yInjected) {
	window.__linkedinA11yInjected = true;
}

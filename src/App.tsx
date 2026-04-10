import {
	AlertTriangle,
	Briefcase,
	Building2,
	CheckCircle2,
	FileText,
	Loader2,
	Search,
	User,
	XCircle,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import "./App.css";
import Report from "./components/Report";
import type {
	AnalysisReport,
	ContentScriptResponse,
	ImageAnalysis,
	PostContent,
} from "./types/analysis";
import type { LinkedInContext } from "./utils/context";
import { getContextLabel } from "./utils/context";
import { logError } from "./utils/logger";
import { analyzeImages } from "./utils/ocr";
import {
	areHashtagsAtEnd,
	calculateReadability,
	countEmojis,
	extractHashtags,
} from "./utils/readability";
import { calculateScore } from "./utils/scoring";

function getContextIcon(context: LinkedInContext, size = 16) {
	switch (context) {
		case "post":
			return <FileText size={size} />;
		case "job":
			return <Briefcase size={size} />;
		case "profile":
			return <User size={size} />;
		case "company":
			return <Building2 size={size} />;
		default:
			return <Search size={size} />;
	}
}

export default function App() {
	const [status, setStatus] = useState<ReactNode>("Prêt à analyser");
	const [loading, setLoading] = useState(false);
	const [report, setReport] = useState<AnalysisReport | null>(null);
	const [context, setContext] = useState<LinkedInContext | null>(null);

	async function handleAnalyze() {
		setLoading(true);
		setStatus("Vérification...");
		setReport(null);
		setContext(null);

		try {
			// 1. Vérifier qu'on est sur LinkedIn
			const [tab] = await chrome.tabs.query({
				active: true,
				currentWindow: true,
			});

			if (!tab?.id) {
				throw new Error("Aucun onglet actif");
			}

			if (!tab.url?.startsWith("https://www.linkedin.com/")) {
				setStatus(
					<>
						<AlertTriangle size={16} /> Ouvrez LinkedIn pour analyser du contenu
					</>,
				);
				setLoading(false);
				return;
			}

			setStatus("Détection du contexte...");

			// 2. Petite pause pour laisser le content script s'initialiser
			await new Promise((resolve) => setTimeout(resolve, 300));

			// 3. Tenter de récupérer le contenu
			// frameId: 0 cible uniquement le frame principal (évite les réponses parasites des iframes)
			let response: ContentScriptResponse | undefined;
			try {
				response = await chrome.tabs.sendMessage(
					tab.id,
					{ type: "GET_LINKEDIN_CONTENT" },
					{ frameId: 0 },
				);
			} catch (_error) {
				// Si échec, réinjecter et réessayer (la vérification de tab.url a déjà été faite)
				if (!tab.url?.startsWith("https://www.linkedin.com/")) {
					throw new Error("Injection refusée : page non autorisée");
				}
				await chrome.scripting.executeScript({
					target: { tabId: tab.id },
					files: ["contentScript.js"],
				});

				await new Promise((resolve) => setTimeout(resolve, 500));

				response = await chrome.tabs.sendMessage(
					tab.id,
					{ type: "GET_LINKEDIN_CONTENT" },
					{ frameId: 0 },
				);
			}

			if (!response?.success) {
				throw new Error(response?.error || "Échec extraction contenu");
			}

			const detectedContext: LinkedInContext = response.context;
			setContext(detectedContext);

			const contextLabel = getContextLabel(detectedContext);

			// 4. Analyser selon le contexte
			switch (detectedContext) {
				case "post":
					await analyzePost(
						response.content as PostContent,
						detectedContext,
						contextLabel,
					);
					break;

				case "job":
					setStatus(
						<>
							{getContextIcon(detectedContext)} {contextLabel} détecté - Analyse
							bientôt disponible !
						</>,
					);
					setLoading(false);
					// TODO: Implémenter analyzeJob()
					break;

				case "profile":
					setStatus(
						<>
							{getContextIcon(detectedContext)} {contextLabel} détecté - Analyse
							bientôt disponible !
						</>,
					);
					setLoading(false);
					// TODO: Implémenter analyzeProfile()
					break;

				default:
					setStatus(
						<>
							<AlertTriangle size={16} /> Type de contenu non supporté pour le
							moment
						</>,
					);
					setLoading(false);
			}
		} catch (error) {
			logError("[Analysis Error]", error);
			setStatus(
				<>
					<XCircle size={16} /> Une erreur s'est produite. Réessayez.
				</>,
			);
		} finally {
			setLoading(false);
		}
	}

	async function analyzePost(
		content: PostContent,
		ctx: LinkedInContext,
		contextLabel: string,
	) {
		if (!content.text && content.images.length === 0) {
			setStatus(
				<>
					<AlertTriangle size={16} /> Aucun contenu détecté sur ce post
				</>,
			);
			return;
		}

		setStatus(
			<>
				{getContextIcon(ctx)} Analyse du {contextLabel} ({content.images.length}{" "}
				images)...
			</>,
		);

		// A. Analyse des images (OCR + contraste)
		let imageAnalyses: ImageAnalysis[] = [];
		if (content.images.length > 0) {
			setStatus("Analyse des images (OCR)...");
			imageAnalyses = await analyzeImages(content.images);
		}

		// B. Analyse de la lisibilité du texte
		const readability = calculateReadability(content.text);

		// C. Comptage emojis/hashtags
		const emojiCount = countEmojis(content.text);
		const hashtags = extractHashtags(content.text);
		const hashtagsAtEnd = areHashtagsAtEnd(content.text);

		// D. Calcul du score global
		setStatus("Calcul du score...");
		const analysisReport = calculateScore({
			images: imageAnalyses,
			readability,
			emojiCount,
			hashtagCount: hashtags.length,
			hashtagsAtEnd,
		});

		setReport(analysisReport);
		setStatus(
			<>
				<CheckCircle2 size={16} /> Analyse terminée
			</>,
		);
	}

	function handleReset() {
		setReport(null);
		setContext(null);
		setStatus("Prêt à analyser");
	}

	return (
		<div className="app-container">
			<header>
				<h1>LinkedIn A11Y Auditor</h1>
				<p className="subtitle">
					{context ? (
						<>
							{getContextIcon(context, 14)} {getContextLabel(context)}
						</>
					) : (
						"Analyseur d'accessibilité"
					)}
				</p>
			</header>

			<div className="status-bar">{status}</div>

			{!report && (
				<button
					type="button"
					onClick={handleAnalyze}
					disabled={loading}
					className="analyze-button"
				>
					{loading ? (
						<>
							<Loader2 size={16} className="icon-spin" /> Analyse en cours...
						</>
					) : (
						<>
							<Search size={16} /> Analyser cette page
						</>
					)}
				</button>
			)}

			{report && (
				<>
					<Report report={report} />
					<button type="button" onClick={handleReset} className="reset-button">
						Nouvelle analyse
					</button>
				</>
			)}
		</div>
	);
}

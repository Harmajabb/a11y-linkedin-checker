// OCR avec Tesseract.js pour extraire le texte des images

import type { WorkerOptions } from "tesseract.js";
import { createWorker } from "tesseract.js";
import type { ImageAnalysis } from "../types/analysis";
import { checkContrast, extractImageColors } from "./contrast";
import { log, logError } from "./logger";

// Extrait le texte d'une image via OCR

export async function extractTextFromImage(imageUrl: string): Promise<string> {
	// workerBlobURL: false → Tesseract crée new Worker(workerPath) directement,
	// sans passer par un blob+importScripts qui est bloqué par la CSP Chrome MV3.
	const options: Partial<WorkerOptions> = {
		workerBlobURL: false,
		logger: (m) => log("[Tesseract]", m),
	};

	if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
		options.workerPath = chrome.runtime.getURL("worker.min.js");
		options.corePath = chrome.runtime.getURL(
			"tesseract-core/tesseract-core-simd-lstm.wasm.js",
		);
	}

	const worker = await createWorker("fra+eng", 1, options);

	try {
		const {
			data: { text },
		} = await worker.recognize(imageUrl);
		return text.trim();
	} finally {
		await worker.terminate();
	}
}

const OCR_TIMEOUT_MS = 30000;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
	const timeout = new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms));
	return Promise.race([promise, timeout]);
}

// Analyse complète d'une image : OCR + contraste
// dataUrl est préféré à url pour l'analyse (évite les problèmes CORS depuis la popup)

export async function analyzeImage(
	url: string,
	alt: string | null,
	hasAlt: boolean,
	dataUrl?: string,
): Promise<ImageAnalysis> {
	const analysisSource = dataUrl || url;

	const analysis: ImageAnalysis = {
		url,
		hasAlt,
		altText: alt,
		extractedText: null,
		contrast: null,
	};

	try {
		// 1. Extraction du texte via OCR (avec timeout de sécurité)
		const text = await withTimeout(extractTextFromImage(analysisSource), OCR_TIMEOUT_MS, "");
		analysis.extractedText = text || null;

		// 2. Si du texte est détecté, analyser le contraste
		if (text && text.length > 3) {
			const colors = await withTimeout(
				extractImageColors(analysisSource),
				OCR_TIMEOUT_MS,
				{ foreground: "#000000", background: "#FFFFFF" },
			);
			analysis.contrast = checkContrast(colors.foreground, colors.background);
		}
	} catch (error) {
		analysis.error = error instanceof Error ? error.message : "Unknown error";
		logError("[OCR Error]", error);
	}

	return analysis;
}

// Analyse multiple d'images en parallèle (avec limite de concurrence)

export async function analyzeImages(
	images: Array<{ url: string; alt: string | null; hasAlt: boolean; dataUrl?: string }>,
): Promise<ImageAnalysis[]> {
	const BATCH_SIZE = 2; // Limiter à 2 images simultanées pour performance
	const results: ImageAnalysis[] = [];

	for (let i = 0; i < images.length; i += BATCH_SIZE) {
		const batch = images.slice(i, i + BATCH_SIZE);
		const batchResults = await Promise.all(
			batch.map((img) => analyzeImage(img.url, img.alt, img.hasAlt, img.dataUrl)),
		);
		results.push(...batchResults);
	}

	return results;
}

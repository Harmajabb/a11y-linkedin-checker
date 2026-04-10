// Calcul du contraste de couleurs selon WCAG 2.1

import type { ContrastResult } from "../types/analysis";

// Convertit une couleur hexadécimale en RGB

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
	const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
	return result
		? {
				r: parseInt(result[1], 16),
				g: parseInt(result[2], 16),
				b: parseInt(result[3], 16),
			}
		: null;
}

// Calcule la luminance relative d'une couleur RGB

function getLuminance(r: number, g: number, b: number): number {
	const [rs, gs, bs] = [r, g, b].map((c) => {
		const srgb = c / 255;
		return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
	});

	return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

// Calcule le ratio de contraste entre deux couleurs

export function calculateContrastRatio(color1: string, color2: string): number {
	const rgb1 = hexToRgb(color1);
	const rgb2 = hexToRgb(color2);

	if (!rgb1 || !rgb2) return 1;

	const lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
	const lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);

	const lighter = Math.max(lum1, lum2);
	const darker = Math.min(lum1, lum2);

	return (lighter + 0.05) / (darker + 0.05);
}

// Vérifie si le contraste respecte WCAG AA/AAA

export function checkContrast(
	foreground: string,
	background: string,
): ContrastResult {
	const ratio = calculateContrastRatio(foreground, background);

	return {
		ratio: Math.round(ratio * 100) / 100,
		wcagAA: ratio >= 4.5,
		wcagAAA: ratio >= 7,
		passesText: ratio >= 4.5,
		passesLargeText: ratio >= 3,
	};
}

// Valide qu'une URL pointe vers un domaine LinkedIn autorisé
function isValidLinkedInImageUrl(url: string): boolean {
	// Les data URLs (base64) sont autorisées — elles proviennent du content script LinkedIn
	if (url.startsWith("data:image/")) return true;

	try {
		const parsed = new URL(url);
		return (
			parsed.protocol === "https:" &&
			(parsed.hostname.endsWith(".linkedin.com") ||
				parsed.hostname.endsWith(".licdn.com"))
		);
	} catch {
		return false;
	}
}

// Extrait les couleurs dominantes d'une image
// Retourne { text, background } avec les couleurs hexadécimales

export async function extractImageColors(
	imageUrl: string,
): Promise<{ foreground: string; background: string }> {
	return new Promise((resolve, reject) => {
		if (!isValidLinkedInImageUrl(imageUrl)) {
			reject(new Error("URL d'image non autorisée"));
			return;
		}

		const img = new Image();
		img.crossOrigin = "anonymous";

		img.onload = () => {
			const canvas = document.createElement("canvas");
			const ctx = canvas.getContext("2d");

			if (!ctx) {
				reject(new Error("Canvas context not available"));
				return;
			}

			// Réduire la résolution pour performance
			const MAX_SIZE = 200;
			let width = img.width;
			let height = img.height;

			if (width > height && width > MAX_SIZE) {
				height = (height * MAX_SIZE) / width;
				width = MAX_SIZE;
			} else if (height > MAX_SIZE) {
				width = (width * MAX_SIZE) / height;
				height = MAX_SIZE;
			}

			canvas.width = width;
			canvas.height = height;
			ctx.drawImage(img, 0, 0, width, height);

			const imageData = ctx.getImageData(0, 0, width, height);
			const pixels = imageData.data;

			// Échantillonnage de pixels
			const colorCounts: Map<string, number> = new Map();

			for (let i = 0; i < pixels.length; i += 16) {
				// Échantillonner tous les 4 pixels
				const r = pixels[i];
				const g = pixels[i + 1];
				const b = pixels[i + 2];

				const hex = rgbToHex(r, g, b);
				colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
			}

			// Trier par fréquence
			const sortedColors = Array.from(colorCounts.entries()).sort(
				(a, b) => b[1] - a[1],
			);

			if (sortedColors.length < 2) {
				resolve({ foreground: "#000000", background: "#FFFFFF" });
				return;
			}

			// Heuristique simple : couleur la plus fréquente = fond
			const background = sortedColors[0][0];

			// Trouver la couleur avec le plus fort contraste par rapport au fond
			let maxContrast = 0;
			let foreground = sortedColors[1][0];

			for (const [color] of sortedColors.slice(1, 10)) {
				const contrast = calculateContrastRatio(color, background);
				if (contrast > maxContrast) {
					maxContrast = contrast;
					foreground = color;
				}
			}

			resolve({ foreground, background });
		};

		img.onerror = () => {
			reject(new Error("Failed to load image"));
		};

		img.src = imageUrl;
	});
}

//  Convertit RGB en hexadécimal

function rgbToHex(r: number, g: number, b: number): string {
	return (
		"#" +
		[r, g, b]
			.map((x) => {
				const hex = x.toString(16);
				return hex.length === 1 ? `0${hex}` : hex;
			})
			.join("")
	);
}

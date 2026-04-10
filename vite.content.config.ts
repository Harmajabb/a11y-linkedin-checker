import { defineConfig } from "vite";

// Build séparé pour le content script : produit un IIFE self-contained
// sans import externe, compatible avec chrome.scripting.executeScript
export default defineConfig({
	build: {
		lib: {
			entry: "src/contentScript.ts",
			name: "ContentScript",
			formats: ["iife"],
			fileName: () => "contentScript.js",
		},
		outDir: "dist",
		emptyOutDir: false,
	},
});

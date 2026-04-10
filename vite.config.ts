import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	build: {
		rollupOptions: {
			input: {
				main: "index.html",
				background: "src/background.ts",
			},
			output: {
				entryFileNames: (chunk) => {
					if (chunk.name === "background") return "background.js";
					return "assets/[name]-[hash].js";
				},
			},
		},
	},
});

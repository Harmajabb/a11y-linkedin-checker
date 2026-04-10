// Utilitaire de log conditionnel : actif uniquement en mode développement
const IS_DEV = import.meta.env.DEV;

export const log = IS_DEV ? console.log.bind(console) : () => {};
export const logWarn = IS_DEV ? console.warn.bind(console) : () => {};
export const logError = IS_DEV ? console.error.bind(console) : () => {};

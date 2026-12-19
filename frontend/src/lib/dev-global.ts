// Vite's development bundle of the Cognito buffer dependency expects Node's global alias.
if (import.meta.env.DEV) Object.assign(globalThis, { global: globalThis });

export { now, iso } from './clock';
export const padMonth = (t: number) => new Date(t).toISOString().slice(0, 7);

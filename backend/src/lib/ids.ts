import { randomUUID } from 'node:crypto';
import { now } from './clock';
/** Time-sortable unique id: 9 base36 time chars + 8 random chars. */
export const newId = () => now().toString(36).padStart(9, '0') + randomUUID().replace(/-/g, '').slice(0, 8);

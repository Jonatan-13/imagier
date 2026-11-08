import { base } from '$app/paths';

/** Foto `n` (empezando en 1) de una entrada: static/img/<id>-<n>.webp */
export const imageUrl = (id: string, n: number) => `${base}/img/${id}-${n}.webp`;

/** Audio lento: static/audio/<nombre>.slow.mp3 (nombre = id, id.ex1, id.ex2…) */
export const audioUrl = (name: string) => `${base}/audio/${name}.slow.mp3`;

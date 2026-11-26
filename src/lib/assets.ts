import { base } from '$app/paths';

/** Photo `n` (starting at 1) of an entry: static/img/<id>-<n>.webp */
export const imageUrl = (id: string, n: number) => `${base}/img/${id}-${n}.webp`;

/** Slow audio: static/audio/<name>.slow.mp3 (name = id, id.ex1, id.ex2…) */
export const audioUrl = (name: string) => `${base}/audio/${name}.slow.mp3`;

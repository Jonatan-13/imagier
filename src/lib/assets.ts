import { base } from '$app/paths';

/** Photo `n` (starting at 1) of an entry: static/img/<theme>/<id>-<n>.webp */
export const imageUrl = (theme: string, id: string, n: number) => `${base}/img/${theme}/${id}-${n}.webp`;

/** Slow audio: static/audio/<theme>/<name>.slow.mp3 (name = id, id.ex1, id.ex2…) */
export const audioUrl = (theme: string, name: string) => `${base}/audio/${theme}/${name}.slow.mp3`;

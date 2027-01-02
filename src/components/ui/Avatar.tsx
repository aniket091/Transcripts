'use client';

import { useBroken } from './useBroken';


const FALLBACK = 'https://cdn.discordapp.com/embed/avatars/0.png';

export function Avatar({ src, alt = '', size }: { src: string | null; alt?: string; size?: number }) {
  const { broken, image } = useBroken(src || FALLBACK);
  return <img {...image} src={broken ? FALLBACK : image.src} alt={alt} width={size} height={size} loading="lazy" />;
}

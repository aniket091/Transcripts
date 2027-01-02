'use client';

import { useTicket } from '@/components/ticket/TicketContext';
import { useBroken } from '@/components/ui/useBroken';
import { useEffect, useRef, useState } from 'react';
import type { StickerDTO } from '@/lib/types';
import { StickerIcon } from 'lucide-react';


const LOTTIE = 3;

export function Stickers({ stickers }: { stickers: StickerDTO[] }) {
  if (!stickers.length) return null;
  return (
    <div className="stickers">
      {stickers.map((sticker) => (
        <Sticker key={sticker.id} sticker={sticker} />
      ))}
    </div>
  );
}

function MissingSticker({ name }: { name: string }) {
  return (
    <div className="sticker-missing" title={name}>
      <StickerIcon size={28} strokeWidth={1.5} />
      <span>{name}</span>
    </div>
  );
}

function Sticker({ sticker }: { sticker: StickerDTO }) {
  const [failed, setFailed] = useState(false);
  const { offline } = useTicket();
  if (failed || (sticker.format === LOTTIE && offline)) return <MissingSticker name={sticker.name} />;
  if (sticker.format === LOTTIE) return <LottieSticker sticker={sticker} onError={() => setFailed(true)} />;
  return <StickerPicture sticker={sticker} />;
}

function StickerPicture({ sticker }: { sticker: StickerDTO }) {
  const src =
    sticker.format === 4
      ? `https://media.discordapp.net/stickers/${sticker.id}.gif?size=320`
      : `https://cdn.discordapp.com/stickers/${sticker.id}.png?size=320`;
  const { broken, image } = useBroken(src);
  if (broken) return <MissingSticker name={sticker.name} />;
  return (
    <img
      {...image}
      className="sticker"
      alt={sticker.name}
      title={sticker.name}
      width={160}
      height={160}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

function LottieSticker({ sticker, onError }: { sticker: StickerDTO; onError: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const failed = useRef(onError);

  useEffect(() => {
    const controller = new AbortController();
    let stop = () => {};
    const play = async () => {
      const [{ default: lottie }, response] = await Promise.all([
        import('lottie-web/build/player/lottie_light'),
        fetch(`https://cdn.discordapp.com/stickers/${sticker.id}.json`, {
          signal: controller.signal,
          referrerPolicy: 'no-referrer',
        }),
      ]);
      if (!response.ok) throw new Error(`Sticker ${sticker.id}: ${response.status}`);
      const animationData: unknown = await response.json();
      if (controller.signal.aborted || !box.current) return;
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const animation = lottie.loadAnimation({
        container: box.current,
        renderer: 'svg',
        loop: !still,
        autoplay: !still,
        animationData,
      });
      stop = () => animation.destroy();
    };
    play().catch(() => !controller.signal.aborted && failed.current());
    return () => {
      controller.abort();
      stop();
    };
  }, [sticker.id]);

  return <div ref={box} className="sticker" role="img" aria-label={sticker.name} title={sticker.name} />;
}

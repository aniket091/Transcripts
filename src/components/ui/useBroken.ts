import { useEffect, useRef, useState } from 'react';


export function useBroken(src: string) {
  const [broken, setBroken] = useState<string | null>(null);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (image.current?.complete) image.current.decode().catch(() => setBroken(src));
  }, [src]);
  return { broken: broken === src, image: { ref: image, src, onError: () => setBroken(src) } };
}

/** A team's screenshot. The link is signed and short-lived, so the image optimiser cannot cache it; the file is already resized to WebP on upload. */
// eslint-disable-next-line @next/next/no-img-element
export const Shot = ({ m }: { m: { url: string; alt: string; width: number; height: number } }) => <img src={m.url} alt={m.alt} width={m.width} height={m.height} loading="lazy" className="h-auto w-full rounded-[14px] border-4 border-ink" />;

import { logoLink } from "@/lib/queries";
/** A partner's logo, or their name in plain type when we have no logo. */
export async function PartnerLogo({ p }: { p: { name: string; logoUrl: string | null } }) {
  const src = await logoLink(p.logoUrl);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={p.name} loading="lazy" className="max-h-20 w-auto max-w-full object-contain" /> : <>{p.name}</>;
}

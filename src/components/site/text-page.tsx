import type { ReactNode } from "react";
import { PageHero, RichText, Section } from "./chrome";
/** Text pages share one calm layout. Legal drafts carry a banner until a lawyer has signed them off. */
export function TextPage({ title, intro, text, draft, children }: { title: string; intro?: ReactNode; text: string; draft?: boolean; children?: ReactNode }) {
  return <><PageHero title={title} intro={intro} /><main id="main"><Section tone="ivory" tight>{draft ? <p className="notice notice-warn mb-10 max-w-[44em]"><strong>DRAFT, FOR LEGAL REVIEW.</strong> A lawyer has not approved this text yet. Last changed 23 December 2026.</p> : null}<RichText text={text} className="max-w-[40em]" />{children}</Section></main></>;
}

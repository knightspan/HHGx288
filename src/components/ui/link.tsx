import NextLink from "next/link";
import type { ComponentProps } from "react";
/** A link that loads its page when tapped, not before. Almost every page here is made for one person, so loading them early
    costs the server and the visitor's data plan about thirty requests a page, and saves no time. */
export default function Link(props: ComponentProps<typeof NextLink>) { return <NextLink prefetch={false} {...props} />; }

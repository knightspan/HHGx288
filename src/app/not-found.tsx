import Link from "@/components/ui/link";
import { Page, PageHero, SiteFooter } from "@/components/site/chrome";
export default function NotFound() { return <Page><PageHero title="Out! That one missed the line." intro="This page does not exist, or it is not yours to open."><Link className="btn" href="/events">See the events</Link></PageHero><main id="main" /><SiteFooter /></Page>; }

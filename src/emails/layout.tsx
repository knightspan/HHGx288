import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";

export interface EmailProps { subject: string; body: string; actionLabel?: string | null; actionUrl?: string | null; unsubscribeUrl?: string | null }

export function EmailLayout({ subject, body, actionLabel, actionUrl, unsubscribeUrl }: EmailProps) {
  const font = "Mukta, 'Segoe UI', Arial, sans-serif";
  return (
    <Html lang="en">
      <Head />
      <Preview>{body.replace(/\s+/g, " ").slice(0, 120)}</Preview>
      <Body style={{ margin: 0, background: "#FFF6E8", fontFamily: font, color: "#0A0C2A" }}>
        <Section style={{ background: "#11143F", borderBottom: "8px solid #FFB81F", padding: "20px 24px" }}>
          <Text style={{ margin: 0, color: "#FFF6E8", fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700 }}>Hacker House Gurgaon</Text>
        </Section>
        <Container style={{ maxWidth: 560, padding: "28px 24px" }}>
          <Heading as="h1" style={{ fontFamily: "Georgia, serif", fontSize: 28, lineHeight: "34px", margin: "0 0 16px" }}>{subject}</Heading>
          {body.split(/\n{2,}/).map((p, i) => (
            <Text key={i} style={{ fontSize: 17, lineHeight: "26px", margin: "0 0 16px", whiteSpace: "pre-line" }}>{p}</Text>
          ))}
          {actionLabel && actionUrl ? (
            <Button href={actionUrl} style={{ background: "#FFB81F", color: "#0A0C2A", border: "3px solid #0A0C2A", borderRadius: 12, padding: "14px 24px", fontWeight: 800, fontSize: 17 }}>{actionLabel}</Button>
          ) : null}
          <Hr style={{ borderColor: "#0A0C2A", opacity: 0.2, margin: "28px 0 12px" }} />
          <Text style={{ fontSize: 14, lineHeight: "20px", margin: 0 }}>Hacker House Gurgaon × Two88, 288, Sector 45, Gurugram</Text>
          {unsubscribeUrl ? <Text style={{ fontSize: 14 }}><Link href={unsubscribeUrl}>Unsubscribe</Link></Text> : null}
        </Container>
      </Body>
    </Html>
  );
}

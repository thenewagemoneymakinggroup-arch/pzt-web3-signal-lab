import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

import type { TemplateEntry } from './registry'

interface AcademyInviteEmailProps {
  lessonTitle?: string
  inviterEmail?: string
  lessonUrl?: string
  academyUrl?: string
  note?: string
}

export const AcademyInviteEmail = ({
  lessonTitle = 'a PZT AI Academy lesson',
  inviterEmail = 'a PZT Web3 Signal Lab user',
  lessonUrl = 'https://pztweb3lab.com/academy',
  academyUrl = 'https://pztweb3lab.com/academy',
  note = '',
}: AcademyInviteEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`${inviterEmail} invited you to the lesson “${lessonTitle}”`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>You were invited to a lesson</Heading>
        <Text style={text}>
          <strong>{inviterEmail}</strong> invited you to the PZT AI Academy lesson{' '}
          <strong>“{lessonTitle}”</strong>. Read it, take the short assessment, and your result is
          recorded on your own account.
        </Text>
        {note ? <Text style={text}>{note}</Text> : null}
        <Text style={text}>
          The link below opens the lesson’s practice view directly — the same filters appear in your
          Views switcher on Positions, Discover and PZT AI.
        </Text>
        <Button style={button} href={lessonUrl}>
          Open the lesson view
        </Button>
        <Text style={footer}>
          You can also browse every lesson at {academyUrl}. Nothing in the Academy is financial
          advice and no outcome is guaranteed.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default AcademyInviteEmail

export const template = {
  component: AcademyInviteEmail,
  displayName: 'Academy lesson invitation',
  subject: (data: Record<string, any>) =>
    `${data['inviterEmail'] ?? 'Someone'} invited you to “${
      data['lessonTitle'] ?? 'a PZT AI Academy lesson'
    }”`,
  previewData: {
    lessonTitle: 'Reading the DeFi charts',
    inviterEmail: 'analyst@pztweb3lab.com',
    lessonUrl: 'https://pztweb3lab.com/view?v=example',
    academyUrl: 'https://pztweb3lab.com/academy',
    note: 'Start here before we look at pools together.',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 26px', backgroundColor: '#ffffff' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#0B1F4D',
  margin: '0 0 20px',
}
const text = { fontSize: '14px', color: '#1C1C1C', lineHeight: '1.6', margin: '0 0 22px' }
const button = {
  backgroundColor: '#0B1F4D',
  color: '#F8F8F8',
  fontSize: '14px',
  border: '1px solid #0B1F4D',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#8a8a8a', margin: '28px 0 0' }

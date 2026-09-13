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

interface ViewUpdatedEmailProps {
  viewName?: string
  ownerEmail?: string
  description?: string
  changeSummary?: string
  shareUrl?: string
}

export const ViewUpdatedEmail = ({
  viewName = 'a shared view',
  ownerEmail = 'a PZT Web3 Signal Lab user',
  description = '',
  changeSummary = 'The filters were updated.',
  shareUrl = 'https://pztweb3lab.com',
}: ViewUpdatedEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`${viewName} was updated — open the latest version`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>A shared view was updated</Heading>
        <Text style={text}>
          <strong>{ownerEmail}</strong> changed the view <strong>“{viewName}”</strong> that is shared
          with you on PZT Web3 Signal Lab.
        </Text>
        <Text style={text}>{changeSummary}</Text>
        {description ? <Text style={quote}>{description}</Text> : null}
        <Button style={button} href={shareUrl}>
          Open the latest version
        </Button>
        <Text style={footer}>
          The view also refreshes on its own in your Views switcher on Discover, PZT AI and Profile.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ViewUpdatedEmail

export const template = {
  component: ViewUpdatedEmail,
  displayName: 'Shared view updated',
  subject: (data: Record<string, any>) =>
    `“${data['viewName'] ?? 'A shared view'}” was updated`,
  previewData: {
    viewName: 'High conviction positions',
    ownerEmail: 'analyst@pztweb3lab.com',
    description: 'Open positions only, sorted by unrealised P/L.',
    changeSummary: 'The filters and description were updated.',
    shareUrl: 'https://pztweb3lab.com/view?v=example',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#F8F8F8', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 26px', backgroundColor: '#ffffff' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#0B1F4D',
  margin: '0 0 20px',
}
const text = { fontSize: '14px', color: '#1C1C1C', lineHeight: '1.6', margin: '0 0 22px' }
const quote = {
  fontSize: '14px',
  color: '#1C1C1C',
  lineHeight: '1.6',
  margin: '0 0 22px',
  padding: '12px 14px',
  borderLeft: '3px solid #D4AF37',
  backgroundColor: '#F8F8F8',
}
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

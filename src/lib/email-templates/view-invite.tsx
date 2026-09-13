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

interface ViewInviteEmailProps {
  viewName?: string
  inviterEmail?: string
  role?: string
  shareUrl?: string
}

export const ViewInviteEmail = ({
  viewName = 'a saved view',
  inviterEmail = 'a PZT Web3 Signal Lab user',
  role = 'viewer',
  shareUrl = 'https://pztweb3lab.com',
}: ViewInviteEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`${inviterEmail} shared “${viewName}” with you`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>A view was shared with you</Heading>
        <Text style={text}>
          <strong>{inviterEmail}</strong> shared the view <strong>“{viewName}”</strong> with you on
          PZT Web3 Signal Lab. You have {role === 'editor' ? 'edit' : 'view-only'} access.
        </Text>
        <Text style={text}>
          Open the link below to apply it straight away. It will also appear in your Views switcher
          on Discover, PZT AI and Profile.
        </Text>
        <Button style={button} href={shareUrl}>
          Open the shared view
        </Button>
        <Text style={footer}>
          If you weren't expecting this, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ViewInviteEmail

export const template = {
  component: ViewInviteEmail,
  displayName: 'Shared view invitation',
  subject: (data: Record<string, any>) =>
    `${data['inviterEmail'] ?? 'Someone'} shared “${data['viewName'] ?? 'a saved view'}” with you`,
  previewData: {
    viewName: 'High conviction positions',
    inviterEmail: 'analyst@pztweb3lab.com',
    role: 'viewer',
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

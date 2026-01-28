// Gmail API Integration - Connected via Replit connector
import { google } from 'googleapis';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Gmail not connected');
  }
  return accessToken;
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
// Always call this function again to get a fresh client.
export async function getGmailClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

// Helper to parse email message data
function parseEmailMessage(message: any, emailData: any) {
  const headers = emailData.data.payload?.headers || [];
  const getHeader = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

  const subject = getHeader('Subject');
  const from = getHeader('From');
  const to = getHeader('To');
  const date = getHeader('Date');
  
  // Extract sender name and email
  const fromMatch = from.match(/^(.+?)\s*<(.+?)>$/) || [null, from, from];
  const senderName = fromMatch[1]?.trim().replace(/^"|"$/g, '') || from;
  const senderEmail = fromMatch[2] || from;

  // Get snippet/body
  const snippet = emailData.data.snippet || '';
  const body = getEmailBody(emailData.data.payload);
  const labelIds = emailData.data.labelIds || [];

  return {
    id: message.id!,
    gmailMessageId: message.id!,
    gmailThreadId: message.threadId || message.id!,
    subject: subject || '(Sans objet)',
    senderEmail,
    senderName: senderName || senderEmail,
    bodyPreview: snippet,
    body,
    receivedAt: date ? new Date(date).toISOString() : new Date().toISOString(),
    isRead: !labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
    gmailLabels: labelIds,
    to,
  };
}

// Fetch emails from Gmail inbox (direct read, no storage)
export async function fetchGmailInbox(maxResults: number = 50) {
  const gmail = await getGmailClient();
  
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    labelIds: ['INBOX'],
  });

  const messages = response.data.messages || [];
  const emails = [];

  for (const message of messages) {
    const emailData = await gmail.users.messages.get({
      userId: 'me',
      id: message.id!,
      format: 'full',
    });
    emails.push(parseEmailMessage(message, emailData));
  }

  return emails;
}

// Fetch starred emails from Gmail (direct read, no storage)
export async function fetchGmailStarred(maxResults: number = 50) {
  const gmail = await getGmailClient();
  
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    labelIds: ['STARRED'],
  });

  const messages = response.data.messages || [];
  const emails = [];

  for (const message of messages) {
    const emailData = await gmail.users.messages.get({
      userId: 'me',
      id: message.id!,
      format: 'full',
    });
    emails.push(parseEmailMessage(message, emailData));
  }

  return emails;
}

// Fetch drafts from Gmail (direct read, no storage)
export async function fetchGmailDrafts(maxResults: number = 50) {
  const gmail = await getGmailClient();
  
  const response = await gmail.users.drafts.list({
    userId: 'me',
    maxResults,
  });

  const drafts = response.data.drafts || [];
  const emails = [];

  for (const draft of drafts) {
    const draftData = await gmail.users.drafts.get({
      userId: 'me',
      id: draft.id!,
      format: 'full',
    });
    
    const message = draftData.data.message;
    if (message) {
      const headers = message.payload?.headers || [];
      const getHeader = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';
      
      const subject = getHeader('Subject');
      const to = getHeader('To');
      const body = getEmailBody(message.payload);
      const snippet = message.snippet || '';

      emails.push({
        id: draft.id!,
        gmailMessageId: message.id || draft.id!,
        gmailThreadId: message.threadId || draft.id!,
        draftId: draft.id!,
        subject: subject || '(Sans objet)',
        to: to || '',
        senderEmail: '',
        senderName: 'Moi',
        bodyPreview: snippet,
        body,
        receivedAt: new Date().toISOString(),
        isRead: true,
        isStarred: false,
        gmailLabels: ['DRAFT'],
        isDraft: true,
      });
    }
  }

  return emails;
}

// Fetch archived emails from Gmail (no INBOX label, not TRASH/SPAM)
export async function fetchGmailArchived(maxResults: number = 50) {
  const gmail = await getGmailClient();
  
  // Search for emails that are not in INBOX, TRASH, SPAM, or DRAFT
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    q: '-in:inbox -in:trash -in:spam -in:draft',
  });

  const messages = response.data.messages || [];
  const emails = [];

  for (const message of messages) {
    const emailData = await gmail.users.messages.get({
      userId: 'me',
      id: message.id!,
      format: 'full',
    });
    emails.push(parseEmailMessage(message, emailData));
  }

  return emails;
}

// Legacy function for backwards compatibility
export async function fetchGmailEmails(maxResults: number = 20) {
  return fetchGmailInbox(maxResults);
}

// Extract email body from payload
function getEmailBody(payload: any): string {
  if (!payload) return '';

  if (payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64').toString('utf-8');
  }

  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return Buffer.from(part.body.data, 'base64').toString('utf-8');
      }
      if (part.mimeType === 'text/html' && part.body?.data) {
        return Buffer.from(part.body.data, 'base64').toString('utf-8');
      }
      if (part.parts) {
        const nested = getEmailBody(part);
        if (nested) return nested;
      }
    }
  }

  return '';
}

// Fetch Gmail labels
export async function fetchGmailLabels() {
  const gmail = await getGmailClient();
  
  const response = await gmail.users.labels.list({
    userId: 'me',
  });

  return response.data.labels || [];
}

// Send email via Gmail
export async function sendGmailEmail(to: string, subject: string, body: string) {
  const gmail = await getGmailClient();
  
  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    '',
    body
  ].join('\n');

  const encodedMessage = Buffer.from(message)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const response = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: encodedMessage,
    },
  });

  return response.data;
}

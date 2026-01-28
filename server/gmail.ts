import { google } from 'googleapis';
import { getGmailClientFromDB, isGoogleConnected } from './oauth';

let replitConnectionSettings: any;

async function getReplitAccessToken() {
  if (replitConnectionSettings && replitConnectionSettings.settings.expires_at && new Date(replitConnectionSettings.settings.expires_at).getTime() > Date.now()) {
    return replitConnectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken || !hostname) {
    return null;
  }

  try {
    replitConnectionSettings = await fetch(
      'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
      {
        headers: {
          'Accept': 'application/json',
          'X_REPLIT_TOKEN': xReplitToken
        }
      }
    ).then(res => res.json()).then(data => data.items?.[0]);

    const accessToken = replitConnectionSettings?.settings?.access_token || replitConnectionSettings?.settings?.oauth?.credentials?.access_token;
    return accessToken || null;
  } catch {
    return null;
  }
}

export async function getGmailClient() {
  try {
    return await getGmailClientFromDB();
  } catch {
    const replitToken = await getReplitAccessToken();
    if (replitToken) {
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: replitToken });
      return google.gmail({ version: 'v1', auth: oauth2Client });
    }
    throw new Error('Gmail not connected. Please connect your Google account in Settings.');
  }
}

export async function checkGmailConnection(): Promise<{ connected: boolean; email?: string; source?: string }> {
  const dbConnection = await isGoogleConnected();
  if (dbConnection.connected) {
    return { ...dbConnection, source: 'database' };
  }
  
  const replitToken = await getReplitAccessToken();
  if (replitToken) {
    return { connected: true, source: 'replit' };
  }
  
  return { connected: false };
}

function parseEmailMessage(message: any, emailData: any) {
  const headers = emailData.data.payload?.headers || [];
  const getHeader = (name: string) => headers.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

  const subject = getHeader('Subject');
  const from = getHeader('From');
  const to = getHeader('To');
  const date = getHeader('Date');
  
  const fromMatch = from.match(/^(.+?)\s*<(.+?)>$/) || [null, from, from];
  const senderName = fromMatch[1]?.trim().replace(/^"|"$/g, '') || from;
  const senderEmail = fromMatch[2] || from;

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

export async function fetchGmailArchived(maxResults: number = 50) {
  const gmail = await getGmailClient();
  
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

export async function fetchGmailLabels() {
  const gmail = await getGmailClient();
  
  const response = await gmail.users.labels.list({
    userId: 'me',
  });

  return response.data.labels || [];
}

export async function fetchGmailStats() {
  const gmail = await getGmailClient();
  
  // Get label info with counts
  const labelsToFetch = ['INBOX', 'STARRED', 'DRAFT', 'SENT', 'UNREAD'];
  const stats: Record<string, number> = {};
  
  for (const labelId of labelsToFetch) {
    try {
      const labelInfo = await gmail.users.labels.get({
        userId: 'me',
        id: labelId,
      });
      
      if (labelId === 'INBOX' || labelId === 'UNREAD') {
        stats[labelId.toLowerCase()] = labelInfo.data.messagesUnread || 0;
      } else if (labelId === 'STARRED') {
        stats.starred = labelInfo.data.messagesTotal || 0;
      } else if (labelId === 'DRAFT') {
        stats.drafts = labelInfo.data.messagesTotal || 0;
      } else if (labelId === 'SENT') {
        stats.sent = labelInfo.data.messagesTotal || 0;
      }
    } catch (e) {
      stats[labelId.toLowerCase()] = 0;
    }
  }
  
  // Get archived count (emails not in inbox, trash, spam, draft)
  try {
    const archivedResponse = await gmail.users.messages.list({
      userId: 'me',
      q: '-in:inbox -in:trash -in:spam -in:draft',
      maxResults: 1,
    });
    stats.archived = archivedResponse.data.resultSizeEstimate || 0;
  } catch {
    stats.archived = 0;
  }
  
  return {
    inbox: stats.inbox || stats.unread || 0,
    starred: stats.starred || 0,
    drafts: stats.drafts || 0,
    sent: stats.sent || 0,
    archived: stats.archived || 0,
    needsReview: 0, // This comes from local database
  };
}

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

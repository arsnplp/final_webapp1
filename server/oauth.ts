import { google } from 'googleapis';
import * as localConfig from './local-config';
import { 
  getSupabaseOAuthToken, 
  saveSupabaseOAuthToken, 
  deleteSupabaseOAuthToken,
  isSupabaseConfigured,
  updateSupabaseOAuthToken
} from './supabase';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/userinfo.email',
];

export async function getOAuthConfig() {
  const clientId = localConfig.getGoogleClientId();
  const clientSecret = localConfig.getGoogleClientSecret();
  
  return { clientId, clientSecret };
}

export async function createOAuth2Client(redirectUri: string) {
  const { clientId, clientSecret } = await getOAuthConfig();
  
  if (!clientId || !clientSecret) {
    throw new Error('Google OAuth not configured. Please add CLIENT_ID and CLIENT_SECRET in settings.');
  }
  
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getRedirectUri(req: any) {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${protocol}://${host}/api/auth/google/callback`;
}

export async function getAuthUrl(req: any): Promise<string> {
  const redirectUri = getRedirectUri(req);
  const oauth2Client = await createOAuth2Client(redirectUri);
  
  // Generate base URL with standard parameters
  const baseUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'select_account consent',
  });
  
  // Add authuser=-1 to force Google to show account picker without auto-selecting
  // This prevents automatic login with cached account
  const url = new URL(baseUrl);
  url.searchParams.set('authuser', '-1');
  
  return url.toString();
}

export async function exchangeCodeForTokens(req: any, code: string) {
  const redirectUri = getRedirectUri(req);
  const oauth2Client = await createOAuth2Client(redirectUri);
  
  const { tokens } = await oauth2Client.getToken(code);
  
  oauth2Client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
  const userInfo = await oauth2.userinfo.get();
  
  const expiresAt = tokens.expiry_date ? new Date(tokens.expiry_date) : null;
  
  await saveSupabaseOAuthToken({
    provider: 'google',
    email: userInfo.data.email || 'unknown',
    accessToken: tokens.access_token!,
    refreshToken: tokens.refresh_token || null,
    expiresAt,
    scope: tokens.scope || SCOPES.join(' '),
  });
  
  return {
    email: userInfo.data.email,
    name: userInfo.data.name,
  };
}

export async function getValidAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  
  const token = await getSupabaseOAuthToken('google');
  
  if (!token) {
    return null;
  }
  
  const now = new Date();
  const expiresAt = token.expiresAt ? new Date(token.expiresAt) : null;
  
  if (expiresAt && expiresAt > now) {
    return token.accessToken;
  }
  
  if (!token.refreshToken) {
    return null;
  }
  
  try {
    const { clientId, clientSecret } = await getOAuthConfig();
    
    if (!clientId || !clientSecret) {
      return null;
    }
    
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({
      refresh_token: token.refreshToken,
    });
    
    const { credentials } = await oauth2Client.refreshAccessToken();
    
    const newExpiresAt = credentials.expiry_date ? new Date(credentials.expiry_date) : null;
    
    await updateSupabaseOAuthToken('google', {
      accessToken: credentials.access_token!,
      expiresAt: newExpiresAt,
    });
    
    return credentials.access_token!;
  } catch (error) {
    console.error('Failed to refresh token:', error);
    return null;
  }
}

export async function getGmailClientFromDB() {
  const accessToken = await getValidAccessToken();
  
  if (!accessToken) {
    throw new Error('Gmail not connected. Please connect your Google account.');
  }
  
  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken,
  });
  
  return google.gmail({ version: 'v1', auth: oauth2Client });
}

export const REQUIRED_SCOPES = SCOPES;

export function checkMissingScopes(grantedScopes: string | null | undefined): string[] {
  if (!grantedScopes) {
    return SCOPES;
  }
  
  const granted = grantedScopes.split(' ');
  return SCOPES.filter(scope => !granted.includes(scope));
}

export async function isGoogleConnected(): Promise<{ 
  connected: boolean; 
  email?: string;
  name?: string;
  picture?: string;
  scopes?: string;
  missingScopes?: string[];
  needsReauth?: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { connected: false };
  }
  
  const token = await getSupabaseOAuthToken('google');
  
  if (!token) {
    return { connected: false };
  }
  
  const accessToken = await getValidAccessToken();
  
  if (!accessToken) {
    return { connected: false };
  }
  
  const missingScopes = checkMissingScopes(token.scope);
  const needsReauth = missingScopes.length > 0;
  
  // Fetch user profile info from Google
  let name: string | undefined;
  let picture: string | undefined;
  
  try {
    const { clientId, clientSecret } = await getOAuthConfig();
    if (clientId && clientSecret) {
      const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
      oauth2Client.setCredentials({ access_token: accessToken });
      const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      name = userInfo.data.name || undefined;
      picture = userInfo.data.picture || undefined;
    }
  } catch (error) {
    // Silently fail - just don't include profile info
  }
  
  return { 
    connected: true, 
    email: token.email,
    name,
    picture,
    scopes: token.scope || undefined,
    missingScopes,
    needsReauth,
  };
}

export async function disconnectGoogle(): Promise<boolean> {
  return await deleteSupabaseOAuthToken('google');
}

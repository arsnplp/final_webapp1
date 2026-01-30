import fs from 'fs';
import path from 'path';

const CONFIG_FILE = path.join(process.cwd(), '.app-config.json');

interface LocalConfig {
  supabaseUrl?: string;
  openaiApiKey?: string;
  googleClientId?: string;
  googleClientSecret?: string;
}

function readConfig(): LocalConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const content = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('Error reading config file:', error);
  }
  return {};
}

function writeConfig(config: LocalConfig): void {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing config file:', error);
    throw error;
  }
}

export function getSupabaseUrl(): string | null {
  // Priority: Local config file > Environment variable
  // This allows users to configure via Settings UI and override env vars
  // For serverless (Vercel) where files aren't persistent, env vars are used
  const config = readConfig();
  if (config.supabaseUrl) {
    return config.supabaseUrl;
  }
  // Fallback to environment variable if no local config
  if (process.env.SUPABASE_DATABASE_URL) {
    return process.env.SUPABASE_DATABASE_URL;
  }
  return null;
}

export function setSupabaseUrl(url: string): void {
  const config = readConfig();
  config.supabaseUrl = url;
  writeConfig(config);
}

export function deleteSupabaseUrl(): void {
  const config = readConfig();
  delete config.supabaseUrl;
  writeConfig(config);
}

export function getOpenAIApiKey(): string | null {
  // Priority: Environment variable > Local config file
  if (process.env.OPENAI_API_KEY) {
    return process.env.OPENAI_API_KEY;
  }
  const config = readConfig();
  return config.openaiApiKey || null;
}

export function setOpenAIApiKey(key: string): void {
  const config = readConfig();
  config.openaiApiKey = key;
  writeConfig(config);
}

export function deleteOpenAIApiKey(): void {
  const config = readConfig();
  delete config.openaiApiKey;
  writeConfig(config);
}

export function getGoogleClientId(): string | null {
  // Priority: Environment variable > Local config file
  if (process.env.GOOGLE_CLIENT_ID) {
    return process.env.GOOGLE_CLIENT_ID;
  }
  const config = readConfig();
  return config.googleClientId || null;
}

export function setGoogleClientId(clientId: string): void {
  const config = readConfig();
  config.googleClientId = clientId;
  writeConfig(config);
}

export function getGoogleClientSecret(): string | null {
  // Priority: Environment variable > Local config file
  if (process.env.GOOGLE_CLIENT_SECRET) {
    return process.env.GOOGLE_CLIENT_SECRET;
  }
  const config = readConfig();
  return config.googleClientSecret || null;
}

export function setGoogleClientSecret(clientSecret: string): void {
  const config = readConfig();
  config.googleClientSecret = clientSecret;
  writeConfig(config);
}

export function deleteGoogleOAuthConfig(): void {
  const config = readConfig();
  delete config.googleClientId;
  delete config.googleClientSecret;
  writeConfig(config);
}

export function isConfigured(): boolean {
  return !!getSupabaseUrl();
}

export function getFullConfig(): LocalConfig {
  return readConfig();
}

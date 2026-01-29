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
  const config = readConfig();
  return config.supabaseUrl || process.env.SUPABASE_DATABASE_URL || null;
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
  const config = readConfig();
  return config.openaiApiKey || process.env.OPENAI_API_KEY || null;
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
  const config = readConfig();
  return config.googleClientId || process.env.GOOGLE_CLIENT_ID || null;
}

export function setGoogleClientId(clientId: string): void {
  const config = readConfig();
  config.googleClientId = clientId;
  writeConfig(config);
}

export function getGoogleClientSecret(): string | null {
  const config = readConfig();
  return config.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET || null;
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

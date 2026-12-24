import { Capacitor } from '@capacitor/core';

const TOKEN_KEY = 'promptx.mobile.access-token';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

async function nativeStorage() {
  if (!isNativeApp()) {
    throw new Error('Secure mobile storage is available only inside the PROMPTX Android or iOS app.');
  }
  const { SecureStoragePlugin } = await import('capacitor-secure-storage-plugin');
  return SecureStoragePlugin;
}

export async function saveMobileToken(token: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) {
    throw new Error('The mobile sign-in service returned an invalid session token.');
  }
  const storage = await nativeStorage();
  await storage.set({ key: TOKEN_KEY, value: token });
}

export async function readMobileToken(): Promise<string | null> {
  const storage = await nativeStorage();
  try {
    const result = await storage.get({ key: TOKEN_KEY });
    return result.value || null;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Item with given key does not exist')) return null;
    throw error;
  }
}

export async function clearMobileToken(): Promise<void> {
  const storage = await nativeStorage();
  try {
    await storage.remove({ key: TOKEN_KEY });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Item with given key does not exist')) return;
    throw error;
  }
}

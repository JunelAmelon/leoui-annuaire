import { auth } from './firebase';

/** Prévient l'équipe d'une nouvelle inscription couple. Non bloquant. */
export async function notifySignup(): Promise<void> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;
    await fetch('/api/notify/signup', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  } catch {
    /* silencieux */
  }
}

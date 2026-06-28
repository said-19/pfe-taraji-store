/** Vérifie les variables critiques avant le bootstrap Nest. */
export function assertRequiredEnv(): void {
  const isProd = process.env.NODE_ENV === 'production';
  const missing: string[] = [];
  if (!process.env.JWT_SECRET?.trim()) {
    missing.push('JWT_SECRET');
  }
  if (isProd && !process.env.MONGODB_URI?.trim()) {
    missing.push('MONGODB_URI');
  }
  if (
    isProd &&
    process.env.JWT_SECRET === 'change-me-to-a-long-random-string'
  ) {
    missing.push('JWT_SECRET (valeur par défaut interdite en production)');
  }
  if (missing.length === 0) return;
  throw new Error(
    `Variables d'environnement manquantes ou invalides : ${missing.join(', ')}. ` +
      'Consultez backend/.env.example et configurez le fichier .env sur le serveur.',
  );
}

/**
 * Crée un utilisateur ADMIN dans MongoDB (ou promeut un compte existant).
 * Utilise MONGODB_URI depuis .env ; identifiants via SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
 * ou valeurs par défaut de développement (affichées en console).
 */
import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const SALT_ROUNDS = 12;
const DEFAULT_EMAIL = 'admin@taraji-store.local';
const DEFAULT_PASSWORD = 'TarajiAdmin2026!';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI manquant (.env backend).');
    process.exit(1);
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? DEFAULT_EMAIL).toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD ?? DEFAULT_PASSWORD;

  await mongoose.connect(uri);
  const col = mongoose.connection.db!.collection('users');

  const existing = await col.findOne<{ _id: unknown; role?: string }>({ email });
  if (existing) {
    if (existing.role === 'ADMIN') {
      console.log(`Admin déjà présent : ${email}`);
    } else {
      await col.updateOne(
        { email },
        { $set: { role: 'ADMIN', emailVerified: true, updatedAt: new Date() } },
      );
      console.log(`Compte existant promu ADMIN : ${email}`);
    }
    await mongoose.disconnect();
    return;
  }

  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  await col.insertOne({
    email,
    password: hash,
    firstName: 'Admin',
    lastName: 'Taraji Store',
    emailVerified: true,
    role: 'ADMIN',
    createdAt: new Date(),
    updatedAt: new Date(),
    __v: 0,
  });

  console.log(`Admin créé : ${email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(`Mot de passe par défaut (changez-le en prod) : ${DEFAULT_PASSWORD}`);
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

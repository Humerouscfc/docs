import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

const [email, given] = process.argv.slice(2);
if (!email?.includes('@') || (given && given.length < 10)) {
  console.error('Usage: npm run admin:create -- you@example.com [password of 10+ characters]');
  process.exit(1);
}
const password = given ?? randomBytes(12).toString('base64url');
const db = new PrismaClient();
const data = { passwordHash: await hashPassword(password), role: 'OWNER' as const };
const user = await db.user.upsert({ where: { email: email.toLowerCase() }, update: data, create: { ...data, email: email.toLowerCase(), name: 'Store owner' } });
await db.session.deleteMany({ where: { userId: user.id } });
console.log(`Owner account ready: ${user.email}${given ? '' : `\nPassword: ${password}`}`);
await db.$disconnect();

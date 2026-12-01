// Create (or reset) a Diday team login.
//   npm run admin -- you@example.com "Your Name"
// Prints a new random password. Run it again to reset the password.
import { randomBytes } from 'node:crypto';
import { one, run } from '../db.js';
import { hashPassword } from '../auth.js';

const [email, ...nameParts] = process.argv.slice(2);
if (!email || !email.includes('@')) {
  console.log('Usage: npm run admin -- you@example.com "Your Name"');
  process.exit(1);
}
const name = nameParts.join(' ') || 'Diday team';
const password = randomBytes(9).toString('base64url');
const existing = one('SELECT id FROM users WHERE email = ?', email.toLowerCase());
if (existing) run("UPDATE users SET password_hash = ?, role = 'admin', name = ? WHERE id = ?", hashPassword(password), name, existing.id);
else run("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'admin')", email.toLowerCase(), name, hashPassword(password));
console.log(`\n${existing ? 'Password reset' : 'Admin created'} for ${email}\nPassword: ${password}\n\nSign in at /login and keep this password somewhere safe.\n`);

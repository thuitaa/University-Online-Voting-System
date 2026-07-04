// Run: node scripts/hash-password.js YourPasswordHere
// Prints a bcrypt hash you can paste into the users.password_hash column.
const bcrypt = require('bcrypt');

const plain = process.argv[2];
if (!plain) {
  console.log('Usage: node scripts/hash-password.js <password>');
  process.exit(1);
}

bcrypt.hash(plain, 10).then(hash => {
  console.log('\nBcrypt hash:\n' + hash + '\n');
});

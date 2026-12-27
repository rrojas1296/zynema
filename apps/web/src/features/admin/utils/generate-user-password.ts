const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const passwordLength = 16;
const acceptedByteLimit = 256 - (256 % alphabet.length);

export function generateUserPassword(): string {
  let password: string;
  do {
    password = "";
    while (password.length < passwordLength) {
      const bytes = crypto.getRandomValues(new Uint8Array(passwordLength));
      for (const byte of bytes) {
        // Reject the leftover range so every allowed character is equally likely.
        if (byte >= acceptedByteLimit) continue;
        password += alphabet[byte % alphabet.length];
        if (password.length === passwordLength) break;
      }
    }
  } while (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password));
  return password;
}

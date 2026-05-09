// Generate safe random IDs that fit within 32-bit integer limit (max 2,147,483,647)
// Returns a random integer between 100000 and 999999 (safe 6-digit number)
export function generateSafeId(): number {
  return Math.floor(Math.random() * 900000) + 100000;
}

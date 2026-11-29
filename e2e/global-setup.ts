import { PrismaClient } from "@prisma/client";

// Seeded demo staff must change their password on first login; skip that for the test accounts.
export default async function setup() {
  const db = new PrismaClient();
  await db.user.updateMany({ where: { username: { in: ["admin", "rep1", "tech1"] } }, data: { mustChangePassword: false } });
  await db.$disconnect();
}

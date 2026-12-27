import "reflect-metadata";
import { initializeDataSource } from "../data-source.js";
import { User, UserRole } from "../entities/User.js";
import { hashPassword } from "../auth/password.js";
import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { seedDemoRequests } from "./demoRequests.js";

const demoUsers: ReadonlyArray<{
  name: string;
  email: string;
  role: UserRole;
}> = [
  { name: "Dana", email: "dana@example.com", role: "REQUESTER" },
  { name: "Yossi", email: "yossi@example.com", role: "REQUESTER" },
  { name: "Maya", email: "maya@example.com", role: "REQUESTER" },
  { name: "Amit", email: "amit@example.com", role: "REQUESTER" },
  { name: "Lior", email: "lior@example.com", role: "REQUESTER" },
  { name: "Tamar", email: "tamar@example.com", role: "REQUESTER" },
  { name: "Noa", email: "noa@example.com", role: "VALIDATOR" },
];

export async function seedDatabase(): Promise<User[]> {
  const dataSource = await initializeDataSource();
  const repository = dataSource.getRepository(User);

  const seeded: User[] = [];

  for (const demoUser of demoUsers) {
    const passwordHash = await hashPassword("Demo1234!");
    let user = await repository.findOneBy({ email: demoUser.email });
    if (!user) {
      user = repository.create({
        name: demoUser.name,
        email: demoUser.email,
        passwordHash,
        role: demoUser.role,
        annualAllowance: 20,
      });
    } else {
      user.name = demoUser.name;
      user.passwordHash = passwordHash;
      user.role = demoUser.role;
      user.annualAllowance = 20;
    }
    seeded.push(await repository.save(user));
  }

  const { APP_TIMEZONE } = validateStartupEnvironment();
  await seedDemoRequests(dataSource, seeded, today(APP_TIMEZONE));

  return seeded;
}

if (
  process.argv[1]?.endsWith("seed.ts") ||
  process.argv[1]?.endsWith("seed.js")
) {
  seedDatabase()
    .then(async (users) => {
      console.log(`Seeded ${users.length} demo users and demo requests`);
      await (await import("../data-source.js")).getDataSource().destroy();
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : "Seed failed");
      process.exitCode = 1;
    });
}

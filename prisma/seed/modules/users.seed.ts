import { prisma, hashPassword, assertArabicQuality } from "../utils.js";
import { DEV_DEMO_ACCOUNTS, ADDITIONAL_CLIENT_SEEDS } from "../data/devAccounts.js";
import { UserRole } from "../../../shared/types.js";

export interface SeededUsersContext {
  byRole: Record<UserRole, any>;
  clients: any[];
  allUsers: any[];
}

export async function seedUsers(): Promise<SeededUsersContext> {
  const byRole = {} as Record<UserRole, any>;
  const hashedDevPassword = await hashPassword("Password123!");

  for (const account of DEV_DEMO_ACCOUNTS) {
    assertArabicQuality(account.name, `User(${account.email}).name`);
    assertArabicQuality(account.address, `User(${account.email}).address`);

    const passwordHash =
      account.password === "Password123!"
        ? hashedDevPassword
        : await hashPassword(account.password);

    const existing = await prisma.user.findUnique({
      where: { email: account.email },
      select: { id: true },
    });

    const user = existing
      ? await prisma.user.update({
          where: { email: account.email },
          data: {
            name: account.name,
            role: account.role,
            isApproved: true,
            isEmailVerified: true,
            accountStatus: "ACTIVE",
            phone: account.phone,
            city: account.city,
            address: account.address,
            failedLoginAttempts: 0,
            lockoutUntil: null,
          },
        })
      : await prisma.user.create({
          data: {
            id: account.id,
            email: account.email,
            name: account.name,
            password: passwordHash,
            role: account.role,
            isApproved: true,
            isEmailVerified: true,
            accountStatus: "ACTIVE",
            phone: account.phone,
            city: account.city,
            address: account.address,
          },
        });

    byRole[account.role] = user;
  }

  const additionalClients: any[] = [];
  for (const clientSeed of ADDITIONAL_CLIENT_SEEDS) {
    assertArabicQuality(clientSeed.name, `User(${clientSeed.email}).name`);
    assertArabicQuality(clientSeed.address, `User(${clientSeed.email}).address`);

    const existing = await prisma.user.findUnique({
      where: { email: clientSeed.email },
      select: { id: true },
    });

    const clientUser = existing
      ? await prisma.user.update({
          where: { email: clientSeed.email },
          data: {
            name: clientSeed.name,
            role: UserRole.CLIENT,
            isApproved: true,
            isEmailVerified: true,
            accountStatus: "ACTIVE",
            phone: clientSeed.phone,
            city: clientSeed.city,
            address: clientSeed.address,
            failedLoginAttempts: 0,
            lockoutUntil: null,
          },
        })
      : await prisma.user.create({
          data: {
            id: clientSeed.id,
            email: clientSeed.email,
            name: clientSeed.name,
            password: hashedDevPassword,
            role: UserRole.CLIENT,
            isApproved: true,
            isEmailVerified: true,
            accountStatus: "ACTIVE",
            phone: clientSeed.phone,
            city: clientSeed.city,
            address: clientSeed.address,
          },
        });

    additionalClients.push(clientUser);
  }

  const primaryClient = byRole[UserRole.CLIENT];
  const clients = [primaryClient, ...additionalClients];
  const allUsers = [...Object.values(byRole), ...additionalClients];

  return { byRole, clients, allUsers };
}

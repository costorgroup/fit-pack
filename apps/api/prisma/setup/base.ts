// Reference rows every database needs, demo or real: shared by `pnpm db:seed` and `pnpm db:setup`.
import { type PrismaClient } from '../../src/generated/prisma/client.js';
import { PERMISSIONS, ROLES } from '../../src/modules/rbac/catalog.js';

export const seedBrand = (prisma: PrismaClient) =>
  prisma.publicBrandSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: { key: 'default', companyName: 'FitPack', accentHex: '#01A07E' },
  });

export const seedRbac = async (prisma: PrismaClient) => {
  for (const [code, description] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
  }
  const permissions = await prisma.permission.findMany();
  const byCode = new Map(permissions.map((p) => [p.code, p.id]));
  for (const [code, role] of Object.entries(ROLES)) {
    const saved = await prisma.role.upsert({
      where: { code },
      update: { name: role.name, description: role.description, isStaff: role.isStaff },
      create: { code, name: role.name, description: role.description, isStaff: role.isStaff },
    });
    // The seed keeps the default mapping exact.
    await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
    await prisma.rolePermission.createMany({
      data: role.permissions.map((p) => ({ roleId: saved.id, permissionId: byCode.get(p)! })),
    });
  }
};

// Phase 6 demo data (development only): two refrigerated vans for the DEMO kitchen's city and
// an active driver profile for vozac@fitpack.test. Idempotent.
import { type PrismaClient } from '../src/generated/prisma/client.js';

const VANS = [
  { code: 'KG-HL-01', name: 'Rashladni kombi 1', capacityParcels: 60, maxTempC: '5.0' },
  { code: 'KG-HL-02', name: 'Rashladni kombi 2', capacityParcels: 40, maxTempC: '5.0' },
] as const;

export const seedDelivery = async (prisma: PrismaClient) => {
  const kitchen = await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } });
  for (const v of VANS) {
    await prisma.vehicle.upsert({
      where: { code: v.code },
      create: { ...v, cityId: kitchen.cityId, refrigerated: true },
      update: {},
    });
  }
  const van = await prisma.vehicle.findUniqueOrThrow({ where: { code: VANS[0].code } });
  const driver = await prisma.user.findUnique({ where: { email: 'vozac@fitpack.test' } });
  if (driver) {
    await prisma.driverProfile.upsert({
      where: { userId: driver.id },
      create: { userId: driver.id, cityId: kitchen.cityId, defaultVehicleId: van.id },
      update: {},
    });
  }
};

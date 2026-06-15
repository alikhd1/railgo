import { PrismaClient, Role, ServiceType, ShippingType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ORIGINS = ["Xi'an", 'Shenzhen'];

// Base rate matrix (USD per CBM). FCL rates are lower per-CBM than LCL.
const BASE_RATES: Record<string, number> = {
  'REGULAR-LCL': 150,
  'EXPRESS-LCL': 210,
  'REGULAR-FCL': 120,
  'EXPRESS-FCL': 180,
};

const MIN_CHARGE: Record<string, number> = {
  LCL: 75,
  FCL: 4000,
};

async function main() {
  console.log('🌱 Seeding RailGo database...');

  // ---- Users ----
  const adminPassword = await bcrypt.hash('admin123', 10);
  const expertPassword = await bcrypt.hash('expert123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@railgo.com' },
    update: {},
    create: {
      name: 'RailGo Admin',
      email: 'admin@railgo.com',
      passwordHash: adminPassword,
      role: Role.ADMIN,
    },
  });

  const expert = await prisma.user.upsert({
    where: { email: 'expert@railgo.com' },
    update: {},
    create: {
      name: 'RailGo Expert',
      email: 'expert@railgo.com',
      passwordHash: expertPassword,
      role: Role.EXPERT,
    },
  });

  console.log(`✔ Admin:  ${admin.email}`);
  console.log(`✔ Expert: ${expert.email}`);

  // ---- Pricing rules: origins × service × shipping ----
  for (const origin of ORIGINS) {
    for (const service of [ServiceType.EXPRESS, ServiceType.REGULAR]) {
      for (const shipping of [ShippingType.LCL, ShippingType.FCL]) {
        const key = `${service}-${shipping}`;
        await prisma.pricingRule.upsert({
          where: {
            originCity_serviceType_shippingType: {
              originCity: origin,
              serviceType: service,
              shippingType: shipping,
            },
          },
          update: {
            baseRatePerCbm: BASE_RATES[key],
            minCharge: MIN_CHARGE[shipping],
          },
          create: {
            originCity: origin,
            serviceType: service,
            shippingType: shipping,
            baseRatePerCbm: BASE_RATES[key],
            minCharge: MIN_CHARGE[shipping],
            cargoFactor: 1.0,
            dangerFactor: 1.5,
          },
        });
        console.log(`✔ Pricing rule: ${origin} / ${service} / ${shipping} → $${BASE_RATES[key]}/CBM`);
      }
    }
  }

  // ---- System settings ----
  await prisma.systemSetting.upsert({
    where: { key: 'exchangeRate' },
    update: { value: process.env.EXCHANGE_RATE ?? '580000' },
    create: { key: 'exchangeRate', value: process.env.EXCHANGE_RATE ?? '580000' },
  });
  console.log('✔ SystemSetting: exchangeRate = 580000');

  console.log('✅ Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

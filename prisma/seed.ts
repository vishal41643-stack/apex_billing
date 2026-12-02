/**
 * ApexBilling - Master Database Seed Script
 * Populates foundational Organization, Roles, Permissions, Users, Terminals, and Menu.
 */

import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting ApexBilling database seed...');

  // 1. Create or Find Restaurant Organization
  let restaurant = await prisma.restaurant.findFirst();
  if (!restaurant) {
    restaurant = await prisma.restaurant.create({
      data: {
        legalName: 'Apex Food & Hospitality Pvt Ltd',
        tradeName: 'Royal Spice Restaurant & Cafe',
        gstin: '07AAAAA0000A1Z5',
        phone: '+91 98765 43210',
        email: 'billing@royalspice.com',
        address: 'Plot 42, Sector 18, Commercial Hub, New Delhi, India',
        currency: 'INR',
      },
    });
    console.log(`✅ Created Restaurant: ${restaurant.tradeName} (${restaurant.id})`);
  }

  // 2. Create or Find Primary Branch
  let branch = await prisma.branch.findFirst({
    where: { restaurantId: restaurant.id, branchCode: 'MAIN01' },
  });
  if (!branch) {
    branch = await prisma.branch.create({
      data: {
        restaurantId: restaurant.id,
        branchCode: 'MAIN01',
        branchName: 'Main Counter & Dining',
        address: 'Ground Floor, Sector 18, Commercial Hub, New Delhi',
        phone: '+91 98765 43210',
        gstinOverride: '07AAAAA0000A1Z5',
        fssaiNumber: '10019011000123',
      },
    });
    console.log(`✅ Created Branch: ${branch.branchName} (${branch.id})`);
  }

  // 3. Seed Permissions
  const permissionsData = [
    // Menu
    { key: 'menu:view', module: 'MENU', description: 'View menu items and pricing' },
    { key: 'menu:edit_prices', module: 'MENU', description: 'Create and update menu items and pricing' },
    { key: 'menu:toggle_availability', module: 'MENU', description: 'Enable or disable item availability' },
    // POS & Billing
    { key: 'pos:create_invoice', module: 'POS', description: 'Create and punch bills' },
    { key: 'pos:hold_resume', module: 'POS', description: 'Hold and resume parked carts' },
    { key: 'pos:apply_discount', module: 'POS', description: 'Apply bill and item discounts' },
    { key: 'pos:cancel_invoice', module: 'POS', description: 'Cancel an invoice' },
    { key: 'pos:price_override', module: 'POS', description: 'Override item price at billing' },
    // Payments
    { key: 'payment:collect', module: 'PAYMENT', description: 'Collect and record payments' },
    { key: 'payment:refund', module: 'PAYMENT', description: 'Issue refunds on invoices' },
    // Printing
    { key: 'print:receipt', module: 'PRINTING', description: 'Print thermal receipts' },
    { key: 'print:reprint_duplicate', module: 'PRINTING', description: 'Reprint duplicate invoices' },
    // Shifts
    { key: 'shift:open_close', module: 'SHIFT', description: 'Open and close cashier shifts' },
    { key: 'shift:petty_cash', module: 'SHIFT', description: 'Record cash in and cash out' },
    { key: 'shift:view_expected_cash', module: 'SHIFT', description: 'View system expected cash balance' },
    // Reports & Audits
    { key: 'reports:daily_sales', module: 'REPORTS', description: 'View daily sales summary' },
    { key: 'reports:gst_financials', module: 'REPORTS', description: 'View GST tax and financial reports' },
    { key: 'reports:audit_logs', module: 'AUDIT', description: 'View security audit logs' },
    // Settings & Maintenance
    { key: 'settings:system_config', module: 'SETTINGS', description: 'Manage restaurant settings' },
    { key: 'backup:create_restore', module: 'BACKUP', description: 'Create and restore database backups' },
  ];

  for (const p of permissionsData) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { description: p.description, module: p.module },
      create: p,
    });
  }
  console.log(`✅ Seeded ${permissionsData.length} Permissions.`);

  // 4. Seed Roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Full system access and configuration', isSystem: true },
  });

  const managerRole = await prisma.role.upsert({
    where: { name: 'MANAGER' },
    update: {},
    create: { name: 'MANAGER', description: 'Store supervisor with discount and cancel authorization', isSystem: true },
  });

  const cashierRole = await prisma.role.upsert({
    where: { name: 'CASHIER' },
    update: {},
    create: { name: 'CASHIER', description: 'Front-desk billing and payment collection', isSystem: true },
  });

  // Assign permissions to roles
  const allPermissions = await prisma.permission.findMany();
  for (const perm of allPermissions) {
    // Admin gets all
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: perm.id },
    });

    // Manager gets all except system settings and backup restore
    if (!['settings:system_config', 'backup:create_restore', 'reports:audit_logs'].includes(perm.key)) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: managerRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: managerRole.id, permissionId: perm.id },
      });
    }

    // Cashier gets operational billing permissions
    if ([
      'menu:view',
      'menu:toggle_availability',
      'pos:create_invoice',
      'pos:hold_resume',
      'payment:collect',
      'print:receipt',
      'print:reprint_duplicate',
      'shift:open_close',
      'shift:petty_cash',
      'reports:daily_sales',
    ].includes(perm.key)) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: cashierRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: cashierRole.id, permissionId: perm.id },
      });
    }
  }
  console.log('✅ Configured Role Permissions.');

  // 5. Seed Users (Argon2id Hashed Passwords)
  const defaultPassword = await argon2.hash('Admin@123', {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const adminUser = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      fullName: 'System Administrator',
      email: 'admin@royalspice.com',
      passwordHash: defaultPassword,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId_branchId: { userId: adminUser.id, roleId: adminRole.id, branchId: branch.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id, branchId: branch.id },
  });

  const cashierUser = await prisma.user.upsert({
    where: { username: 'cashier1' },
    update: {},
    create: {
      username: 'cashier1',
      fullName: 'Ramesh Kumar (Cashier)',
      email: 'cashier1@royalspice.com',
      passwordHash: defaultPassword,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId_branchId: { userId: cashierUser.id, roleId: cashierRole.id, branchId: branch.id } },
    update: {},
    create: { userId: cashierUser.id, roleId: cashierRole.id, branchId: branch.id },
  });

  console.log('✅ Seeded Default Users (admin & cashier1 / Pass: Admin@123).');

  // 6. Seed Default Terminal
  const terminal = await prisma.terminal.upsert({
    where: { hardwareUuid: 'DEFAULT-COUNTER-HW-UUID-01' },
    update: {},
    create: {
      branchId: branch.id,
      terminalCode: 'COUNTER-01',
      hardwareUuid: 'DEFAULT-COUNTER-HW-UUID-01',
      terminalName: 'Main Cashier Counter 1',
      printerType: 'ESC_POS_NETWORK',
      printerPaperWidth: 80,
      defaultPrinter: '192.168.1.150:9100',
    },
  });
  console.log(`✅ Registered Default Terminal: ${terminal.terminalCode}`);

  // 7. Seed Menu Categories & Items
  const categories = [
    { name: 'Beverages & Shakes', colorCode: '#3B82F6', order: 1 },
    { name: 'Burgers & Wraps', colorCode: '#EF4444', order: 2 },
    { name: 'Pizzas & Pastas', colorCode: '#F59E0B', order: 3 },
    { name: 'Biryani & Main Course', colorCode: '#10B981', order: 4 },
    { name: 'Desserts & Ice Cream', colorCode: '#8B5CF6', order: 5 },
  ];

  for (const cat of categories) {
    const createdCat = await prisma.menuCategory.upsert({
      where: { branchId_name: { branchId: branch.id, name: cat.name } },
      update: { displayOrder: cat.order, colorCode: cat.colorCode },
      create: {
        branchId: branch.id,
        name: cat.name,
        colorCode: cat.colorCode,
        displayOrder: cat.order,
      },
    });

    if (cat.name === 'Burgers & Wraps') {
      const burger = await prisma.menuItem.upsert({
        where: { branchId_shortCode: { branchId: branch.id, shortCode: 'BUR01' } },
        update: {},
        create: {
          branchId: branch.id,
          categoryId: createdCat.id,
          name: 'Crispy Veg Supreme Burger',
          shortCode: 'BUR01',
          basePrice: 120.0,
          taxRate: 5.0,
          hsnCode: '996331',
        },
      });

      await prisma.itemVariant.upsert({
        where: { menuItemId_name: { menuItemId: burger.id, name: 'Regular' } },
        update: {},
        create: { menuItemId: burger.id, name: 'Regular', price: 120.0 },
      });

      await prisma.itemVariant.upsert({
        where: { menuItemId_name: { menuItemId: burger.id, name: 'Meal with Fries' } },
        update: {},
        create: { menuItemId: burger.id, name: 'Meal with Fries', price: 180.0 },
      });
    }

    if (cat.name === 'Pizzas & Pastas') {
      const pizza = await prisma.menuItem.upsert({
        where: { branchId_shortCode: { branchId: branch.id, shortCode: 'PIZ01' } },
        update: {},
        create: {
          branchId: branch.id,
          categoryId: createdCat.id,
          name: 'Classic Margherita Pizza',
          shortCode: 'PIZ01',
          basePrice: 250.0,
          taxRate: 5.0,
          hsnCode: '996331',
        },
      });

      await prisma.itemVariant.upsert({
        where: { menuItemId_name: { menuItemId: pizza.id, name: 'Medium (8 inch)' } },
        update: {},
        create: { menuItemId: pizza.id, name: 'Medium (8 inch)', price: 250.0 },
      });

      await prisma.itemVariant.upsert({
        where: { menuItemId_name: { menuItemId: pizza.id, name: 'Large (12 inch)' } },
        update: {},
        create: { menuItemId: pizza.id, name: 'Large (12 inch)', price: 420.0 },
      });
    }

    if (cat.name === 'Beverages & Shakes') {
      await prisma.menuItem.upsert({
        where: { branchId_shortCode: { branchId: branch.id, shortCode: 'BEV01' } },
        update: {},
        create: {
          branchId: branch.id,
          categoryId: createdCat.id,
          name: 'Cold Coffee with Ice Cream',
          shortCode: 'BEV01',
          basePrice: 110.0,
          taxRate: 5.0,
          hsnCode: '996331',
        },
      });

      await prisma.menuItem.upsert({
        where: { branchId_shortCode: { branchId: branch.id, shortCode: 'BEV02' } },
        update: {},
        create: {
          branchId: branch.id,
          categoryId: createdCat.id,
          name: 'Mineral Water (Packed 1L)',
          shortCode: 'BEV02',
          basePrice: 30.0,
          taxRate: 18.0, // 18% GST for packed beverages
          hsnCode: '2201',
        },
      });
    }
  }
  console.log('✅ Seeded Sample Categories and Menu Items.');

  // 8. Initialize Invoice Sequence for current Financial Year
  await prisma.invoiceSequence.upsert({
    where: { branchId_financialYear_prefix: { branchId: branch.id, financialYear: '2026-2027', prefix: 'INV' } },
    update: {},
    create: {
      branchId: branch.id,
      financialYear: '2026-2027',
      prefix: 'INV',
      lastNumber: 0,
    },
  });

  // 9. Default System Settings
  const defaultSettings = [
    { key: 'RECEIPT_HEADER', value: 'ROYAL SPICE RESTAURANT & CAFE\nNear Metro Station, New Delhi\nGSTIN: 07AAAAA0000A1Z5 | Ph: 9876543210' },
    { key: 'RECEIPT_FOOTER', value: 'Thank You for Dining With Us!\nPlease Visit Again\nFSSAI Lic: 10019011000123' },
    { key: 'MERCHANT_UPI_VPA', value: 'royalspice@upi' },
    { key: 'MERCHANT_UPI_NAME', value: 'Royal Spice Resto' },
    { key: 'PRINT_COPIES', value: '1' },
    { key: 'ENABLE_ROUND_OFF', value: 'true' },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { branchId_settingKey: { branchId: branch.id, settingKey: s.key } },
      update: { settingValue: s.value },
      create: { branchId: branch.id, settingKey: s.key, settingValue: s.value },
    });
  }
  console.log('✅ Seeded Default System Settings.');

  console.log('🎉 Database Seeding Completed Successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

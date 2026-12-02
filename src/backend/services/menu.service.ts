import { prisma } from '../config/database.js';
import { AppError } from '../middlewares/errorHandler.js';
import { Decimal } from '@prisma/client/runtime/library';

export class MenuService {
  /**
   * Retrieves full menu catalog for a branch, grouped by categories with variants.
   */
  static async getCatalog(branchId: string, includeUnavailable = false) {
    const categories = await prisma.menuCategory.findMany({
      where: {
        branchId,
        ...(includeUnavailable ? {} : { isActive: true }),
      },
      orderBy: { displayOrder: 'asc' },
      include: {
        items: {
          where: includeUnavailable ? {} : { isAvailable: true },
          orderBy: { displayOrder: 'asc' },
          include: {
            variants: {
              where: includeUnavailable ? {} : { isAvailable: true },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
      },
    });

    return categories;
  }

  /**
   * Search menu items by query string (name, shortCode, barcode)
   */
  static async searchItems(branchId: string, query: string) {
    const q = query.trim().toLowerCase();
    const items = await prisma.menuItem.findMany({
      where: {
        branchId,
        isAvailable: true,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { shortCode: { contains: q, mode: 'insensitive' } },
          { barcode: { contains: q, mode: 'insensitive' } },
        ],
      },
      include: {
        variants: {
          where: { isAvailable: true },
          orderBy: { displayOrder: 'asc' },
        },
        category: {
          select: { id: true, name: true, colorCode: true },
        },
      },
      take: 20,
    });

    return items;
  }

  /**
   * Create or update category
   */
  static async saveCategory(branchId: string, data: { id?: string; name: string; displayOrder?: number; colorCode?: string; isActive?: boolean }) {
    if (data.id) {
      return prisma.menuCategory.update({
        where: { id: data.id },
        data: {
          name: data.name,
          displayOrder: data.displayOrder,
          colorCode: data.colorCode,
          isActive: data.isActive,
        },
      });
    }

    return prisma.menuCategory.create({
      data: {
        branchId,
        name: data.name,
        displayOrder: data.displayOrder ?? 0,
        colorCode: data.colorCode ?? '#3B82F6',
        isActive: data.isActive ?? true,
      },
    });
  }

  /**
   * Create or update menu item with optional variants
   */
  static async saveItem(
    branchId: string,
    data: {
      id?: string;
      categoryId: string;
      name: string;
      shortCode?: string;
      barcode?: string;
      description?: string;
      basePrice: number;
      hsnCode?: string;
      taxRate: number;
      isAvailable?: boolean;
      displayOrder?: number;
      variants?: { id?: string; name: string; price: number; isAvailable?: boolean }[];
    }
  ) {
    const { id, categoryId, name, shortCode, barcode, description, basePrice, hsnCode, taxRate, isAvailable, displayOrder, variants } = data;

    if (id) {
      return prisma.$transaction(async (tx) => {
        const updated = await tx.menuItem.update({
          where: { id },
          data: {
            categoryId,
            name,
            shortCode,
            barcode,
            description,
            basePrice: new Decimal(basePrice),
            hsnCode: hsnCode ?? '996331',
            taxRate: new Decimal(taxRate),
            isAvailable: isAvailable ?? true,
            displayOrder: displayOrder ?? 0,
          },
        });

        if (variants && variants.length > 0) {
          for (const v of variants) {
            if (v.id) {
              await tx.itemVariant.update({
                where: { id: v.id },
                data: {
                  name: v.name,
                  price: new Decimal(v.price),
                  isAvailable: v.isAvailable ?? true,
                },
              });
            } else {
              await tx.itemVariant.create({
                data: {
                  menuItemId: id,
                  name: v.name,
                  price: new Decimal(v.price),
                  isAvailable: v.isAvailable ?? true,
                },
              });
            }
          }
        }

        return updated;
      });
    }

    return prisma.$transaction(async (tx) => {
      const created = await tx.menuItem.create({
        data: {
          branchId,
          categoryId,
          name,
          shortCode,
          barcode,
          description,
          basePrice: new Decimal(basePrice),
          hsnCode: hsnCode ?? '996331',
          taxRate: new Decimal(taxRate),
          isAvailable: isAvailable ?? true,
          displayOrder: displayOrder ?? 0,
        },
      });

      if (variants && variants.length > 0) {
        for (const v of variants) {
          await tx.itemVariant.create({
            data: {
              menuItemId: created.id,
              name: v.name,
              price: new Decimal(v.price),
              isAvailable: v.isAvailable ?? true,
            },
          });
        }
      }

      return created;
    });
  }

  /**
   * Fast toggle availability ("86" dish toggle)
   */
  static async toggleAvailability(itemId: string, isAvailable: boolean) {
    const item = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isAvailable },
    });
    return item;
  }
}

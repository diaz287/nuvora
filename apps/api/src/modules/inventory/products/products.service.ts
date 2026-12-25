import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProductStatus,
  ProductVariantStatus,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { ProductQueryDto } from './dto/product-query.dto';

function normalizeSku(sku: string): string {
  const normalized = sku.trim().toUpperCase();
  if (!normalized) {
    throw new BadRequestException('SKU cannot be empty');
  }
  return normalized;
}

function normalizeBarcode(barcode?: string | null): string | null {
  if (barcode === undefined || barcode === null) return null;
  const trimmed = barcode.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toJsonValue(
  attributes?: Record<string, unknown> | null,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (attributes === undefined) return undefined;
  if (attributes === null) return Prisma.DbNull;
  return attributes as Prisma.InputJsonValue;
}

const PRODUCT_INCLUDE = {
  category: {
    select: { id: true, name: true },
  },
  variants: {
    where: { deletedAt: null },
    orderBy: [{ isDefault: 'desc' as const }, { createdAt: 'asc' as const }],
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateCategory(
    tx: Prisma.TransactionClient,
    organizationId: string,
    categoryId: string,
  ): Promise<void> {
    const category = await tx.category.findFirst({
      where: {
        id: categoryId,
        organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException(
        'Category not found or archived in this organization',
      );
    }
  }

  private async ensureUniqueSkuAndBarcode(
    tx: Prisma.TransactionClient,
    organizationId: string,
    skus: string[],
    barcodes: string[],
    excludeVariantId?: string,
  ): Promise<void> {
    if (skus.length > 0) {
      const existingSku = await tx.productVariant.findFirst({
        where: {
          organizationId,
          ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}),
          sku: { in: skus },
        },
        select: { sku: true },
      });

      if (existingSku) {
        throw new ConflictException(
          `SKU "${existingSku.sku}" already exists in this organization`,
        );
      }
    }

    if (barcodes.length > 0) {
      const existingBarcode = await tx.productVariant.findFirst({
        where: {
          organizationId,
          ...(excludeVariantId ? { id: { not: excludeVariantId } } : {}),
          barcode: { in: barcodes },
        },
        select: { barcode: true },
      });

      if (existingBarcode) {
        throw new ConflictException(
          `Barcode "${existingBarcode.barcode}" already exists in this organization`,
        );
      }
    }
  }

  async create(organizationId: string, dto: CreateProductDto) {
    if (!dto.variants || dto.variants.length === 0) {
      throw new BadRequestException('Product must have at least one variant');
    }

    const normalizedVariants = dto.variants.map((variant, index) => {
      const isDefault =
        dto.variants.length === 1 && variant.isDefault === undefined
          ? true
          : Boolean(variant.isDefault);

      return {
        name: variant.name.trim(),
        sku: normalizeSku(variant.sku),
        barcode: normalizeBarcode(variant.barcode),
        attributes: toJsonValue(variant.attributes),
        sellingPrice: new Prisma.Decimal(variant.sellingPrice ?? '0'),
        minStock: new Prisma.Decimal(variant.minStock ?? '0'),
        isDefault,
        status: variant.status ?? ProductVariantStatus.ACTIVE,
        index,
      };
    });

    const defaultVariants = normalizedVariants.filter((v) => v.isDefault);
    if (defaultVariants.length === 0) {
      throw new BadRequestException(
        'Product must have exactly one default variant',
      );
    }
    if (defaultVariants.length > 1) {
      throw new BadRequestException(
        'Only one variant can be marked as default',
      );
    }
    if (defaultVariants[0].status === ProductVariantStatus.ARCHIVED) {
      throw new BadRequestException('Default variant cannot be archived');
    }

    const activeCount = normalizedVariants.filter(
      (v) => v.status === ProductVariantStatus.ACTIVE,
    ).length;
    if (activeCount === 0) {
      throw new BadRequestException(
        'Product must have at least one active variant',
      );
    }

    // Check duplicate SKUs & barcodes inside request payload
    const skuSet = new Set<string>();
    const barcodeSet = new Set<string>();
    for (const v of normalizedVariants) {
      if (skuSet.has(v.sku)) {
        throw new ConflictException(`Duplicate SKU "${v.sku}" in request`);
      }
      skuSet.add(v.sku);

      if (v.barcode) {
        if (barcodeSet.has(v.barcode)) {
          throw new ConflictException(
            `Duplicate barcode "${v.barcode}" in request`,
          );
        }
        barcodeSet.add(v.barcode);
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.categoryId) {
        await this.validateCategory(tx, organizationId, dto.categoryId);
      }

      await this.ensureUniqueSkuAndBarcode(
        tx,
        organizationId,
        [...skuSet],
        [...barcodeSet],
      );

      const product = await tx.product.create({
        data: {
          organizationId,
          categoryId: dto.categoryId ?? null,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          baseUnit: dto.baseUnit.trim(),
          status: dto.status ?? ProductStatus.ACTIVE,
          variants: {
            create: normalizedVariants.map((v) => ({
              name: v.name,
              sku: v.sku,
              barcode: v.barcode,
              attributes: v.attributes,
              sellingPrice: v.sellingPrice,
              minStock: v.minStock,
              isDefault: v.isDefault,
              status: v.status,
            })),
          },
        },
        include: PRODUCT_INCLUDE,
      });

      return product;
    });
  }

  async findAll(organizationId: string, query: ProductQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const sortField = query.sort ?? 'createdAt';
    const order: Prisma.SortOrder =
      query.order?.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const where: Prisma.ProductWhereInput = {
      organizationId,
      ...(query.includeArchived ? {} : { deletedAt: null }),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              {
                variants: {
                  some: {
                    deletedAt: null,
                    OR: [
                      { sku: { contains: search.toUpperCase() } },
                      { barcode: { contains: search } },
                      { name: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortField]: order },
        include: PRODUCT_INCLUDE,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(organizationId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        organizationId,
        deletedAt: null,
      },
      include: PRODUCT_INCLUDE,
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(
    organizationId: string,
    productId: string,
    dto: UpdateProductDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: {
          id: productId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundException('Product not found');
      }

      if (dto.categoryId) {
        await this.validateCategory(tx, organizationId, dto.categoryId);
      }

      const data: Prisma.ProductUncheckedUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.description !== undefined)
        data.description = dto.description?.trim() || null;
      if (dto.baseUnit !== undefined) data.baseUnit = dto.baseUnit.trim();
      if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;
      if (dto.status !== undefined) data.status = dto.status;

      return tx.product.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data,
        include: PRODUCT_INCLUDE,
      });
    });
  }

  async archive(organizationId: string, productId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({
        where: {
          id: productId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundException('Product not found');
      }

      const positiveBalance = await tx.stockBalance.findFirst({
        where: {
          organizationId,
          variant: { productId: existing.id },
          onHand: { gt: 0 },
        },
        select: { id: true },
      });

      if (positiveBalance) {
        throw new ConflictException(
          'Cannot archive a product that still has positive stock. Adjust or transfer stock first.',
        );
      }

      const now = new Date();
      await tx.productVariant.updateMany({
        where: {
          organizationId,
          productId: existing.id,
          deletedAt: null,
        },
        data: {
          status: ProductVariantStatus.ARCHIVED,
          deletedAt: now,
        },
      });

      await tx.product.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: {
          status: ProductStatus.ARCHIVED,
          deletedAt: now,
        },
      });

      return { archived: true, id: existing.id };
    });
  }

  async addVariant(
    organizationId: string,
    productId: string,
    dto: CreateProductVariantDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: {
          id: productId,
          organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }

      const sku = normalizeSku(dto.sku);
      const barcode = normalizeBarcode(dto.barcode);
      const status = dto.status ?? ProductVariantStatus.ACTIVE;
      const isDefault = Boolean(dto.isDefault);

      if (isDefault && status === ProductVariantStatus.ARCHIVED) {
        throw new BadRequestException('Default variant cannot be archived');
      }

      await this.ensureUniqueSkuAndBarcode(
        tx,
        organizationId,
        [sku],
        barcode ? [barcode] : [],
      );

      if (isDefault) {
        await tx.productVariant.updateMany({
          where: {
            organizationId,
            productId: product.id,
            isDefault: true,
            deletedAt: null,
          },
          data: { isDefault: false },
        });
      }

      return tx.productVariant.create({
        data: {
          organizationId,
          productId: product.id,
          name: dto.name.trim(),
          sku,
          barcode,
          attributes: toJsonValue(dto.attributes),
          sellingPrice: new Prisma.Decimal(dto.sellingPrice ?? '0'),
          minStock: new Prisma.Decimal(dto.minStock ?? '0'),
          isDefault,
          status,
        },
      });
    });
  }

  async updateVariant(
    organizationId: string,
    productId: string,
    variantId: string,
    dto: UpdateProductVariantDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findFirst({
        where: {
          id: variantId,
          productId,
          organizationId,
          deletedAt: null,
          product: { deletedAt: null },
        },
      });

      if (!existing) {
        throw new NotFoundException('Product variant not found');
      }

      const nextSku = dto.sku !== undefined ? normalizeSku(dto.sku) : undefined;
      const nextBarcode =
        dto.barcode !== undefined ? normalizeBarcode(dto.barcode) : undefined;

      await this.ensureUniqueSkuAndBarcode(
        tx,
        organizationId,
        nextSku && nextSku !== existing.sku ? [nextSku] : [],
        nextBarcode && nextBarcode !== existing.barcode ? [nextBarcode] : [],
        existing.id,
      );

      const nextStatus = dto.status ?? existing.status;
      if (
        nextStatus === ProductVariantStatus.ARCHIVED &&
        existing.status !== ProductVariantStatus.ARCHIVED
      ) {
        await this.ensureVariantCanBeArchived(
          tx,
          organizationId,
          productId,
          existing.id,
          existing.isDefault && dto.isDefault !== false,
        );
      }

      if (dto.isDefault === true && nextStatus === ProductVariantStatus.ARCHIVED) {
        throw new BadRequestException('Default variant cannot be archived');
      }

      if (dto.isDefault === false && existing.isDefault) {
        throw new ConflictException(
          'Cannot unset the default variant. Mark another active variant as default first.',
        );
      }

      if (dto.isDefault === true && !existing.isDefault) {
        await tx.productVariant.updateMany({
          where: {
            organizationId,
            productId,
            isDefault: true,
            deletedAt: null,
          },
          data: { isDefault: false },
        });
      }

      const data: Prisma.ProductVariantUncheckedUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (nextSku !== undefined) data.sku = nextSku;
      if (nextBarcode !== undefined) data.barcode = nextBarcode;
      if (dto.attributes !== undefined)
        data.attributes = toJsonValue(dto.attributes);
      if (dto.sellingPrice !== undefined)
        data.sellingPrice = new Prisma.Decimal(dto.sellingPrice);
      if (dto.minStock !== undefined)
        data.minStock = new Prisma.Decimal(dto.minStock);
      if (dto.isDefault !== undefined) data.isDefault = dto.isDefault;
      if (dto.status !== undefined) data.status = dto.status;

      return tx.productVariant.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data,
      });
    });
  }

  private async ensureVariantCanBeArchived(
    tx: Prisma.TransactionClient,
    organizationId: string,
    productId: string,
    variantId: string,
    isDefault: boolean,
  ): Promise<void> {
    const positiveBalance = await tx.stockBalance.findFirst({
      where: {
        organizationId,
        variantId,
        onHand: { gt: 0 },
      },
      select: { id: true },
    });

    if (positiveBalance) {
      throw new ConflictException(
        'Cannot archive a variant that still holds positive stock. Adjust or transfer stock first.',
      );
    }

    const activeCount = await tx.productVariant.count({
      where: {
        organizationId,
        productId,
        deletedAt: null,
        status: ProductVariantStatus.ACTIVE,
      },
    });

    if (activeCount <= 1) {
      throw new ConflictException(
        'Cannot archive the only active variant of a product. Archive the product instead.',
      );
    }

    if (isDefault) {
      throw new ConflictException(
        'Cannot archive the default variant. Assign another active default variant first.',
      );
    }
  }

  async archiveVariant(
    organizationId: string,
    productId: string,
    variantId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.productVariant.findFirst({
        where: {
          id: variantId,
          productId,
          organizationId,
          deletedAt: null,
          product: { deletedAt: null },
        },
        select: { id: true, isDefault: true },
      });

      if (!existing) {
        throw new NotFoundException('Product variant not found');
      }

      await this.ensureVariantCanBeArchived(
        tx,
        organizationId,
        productId,
        existing.id,
        existing.isDefault,
      );

      await tx.productVariant.update({
        where: {
          id_organizationId: {
            id: existing.id,
            organizationId,
          },
        },
        data: {
          status: ProductVariantStatus.ARCHIVED,
          deletedAt: new Date(),
        },
      });

      return { archived: true, id: existing.id };
    });
  }
}

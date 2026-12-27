import { Module } from '@nestjs/common';
import { CategoriesController } from './categories/categories.controller';
import { CategoriesService } from './categories/categories.service';
import { WarehousesController } from './warehouses/warehouses.controller';
import { WarehousesService } from './warehouses/warehouses.service';
import { ProductsController } from './products/products.controller';
import { ProductsService } from './products/products.service';
import { StockEngineService } from './stock/stock-engine.service';
import { StockIdempotencyService } from './stock/stock-idempotency.service';

@Module({
  controllers: [CategoriesController, WarehousesController, ProductsController],
  providers: [
    CategoriesService,
    WarehousesService,
    ProductsService,
    StockIdempotencyService,
    StockEngineService,
  ],
  exports: [
    CategoriesService,
    WarehousesService,
    ProductsService,
    StockIdempotencyService,
    StockEngineService,
  ],
})
export class InventoryModule {}

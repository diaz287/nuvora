import { Module } from '@nestjs/common';
import { CategoriesController } from './categories/categories.controller';
import { CategoriesService } from './categories/categories.service';
import { WarehousesController } from './warehouses/warehouses.controller';
import { WarehousesService } from './warehouses/warehouses.service';
import { ProductsController } from './products/products.controller';
import { ProductsService } from './products/products.service';

@Module({
  controllers: [CategoriesController, WarehousesController, ProductsController],
  providers: [CategoriesService, WarehousesService, ProductsService],
  exports: [CategoriesService, WarehousesService, ProductsService],
})
export class InventoryModule {}

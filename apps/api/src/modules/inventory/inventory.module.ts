import { Module } from '@nestjs/common';
import { CategoriesController } from './categories/categories.controller';
import { CategoriesService } from './categories/categories.service';
import { WarehousesController } from './warehouses/warehouses.controller';
import { WarehousesService } from './warehouses/warehouses.service';
import { ProductsController } from './products/products.controller';
import { ProductsService } from './products/products.service';
import { StockEngineService } from './stock/stock-engine.service';
import { StockIdempotencyService } from './stock/stock-idempotency.service';
import { StockOperationsService } from './stock/stock-operations.service';
import { StockBalanceService } from './stock/stock-balance.service';
import { StockController } from './stock/stock.controller';
import { MovementsController } from './movements/movements.controller';
import { MovementsService } from './movements/movements.service';
import { ReconciliationController } from './reconciliation/reconciliation.controller';
import { ReconciliationService } from './reconciliation/reconciliation.service';
import { TransfersController } from './transfers/transfers.controller';
import { TransfersService } from './transfers/transfers.service';
import { OverviewController } from './overview/overview.controller';
import { OverviewService } from './overview/overview.service';

@Module({
  controllers: [
    CategoriesController,
    WarehousesController,
    ProductsController,
    StockController,
    MovementsController,
    ReconciliationController,
    TransfersController,
    OverviewController,
  ],
  providers: [
    CategoriesService,
    WarehousesService,
    ProductsService,
    StockIdempotencyService,
    StockEngineService,
    StockOperationsService,
    StockBalanceService,
    MovementsService,
    ReconciliationService,
    TransfersService,
    OverviewService,
  ],
  exports: [
    CategoriesService,
    WarehousesService,
    ProductsService,
    StockIdempotencyService,
    StockEngineService,
    StockOperationsService,
    StockBalanceService,
    MovementsService,
    ReconciliationService,
    TransfersService,
    OverviewService,
  ],
})
export class InventoryModule {}

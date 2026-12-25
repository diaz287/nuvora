import { Module } from '@nestjs/common';
import { CustomersController } from './customers/customers.controller';
import { CustomersService } from './customers/customers.service';
import { CrmOverviewController } from './crm-overview.controller';
import { NotesController } from './notes/notes.controller';
import { NotesService } from './notes/notes.service';
import { ActivitiesController } from './activities/activities.controller';
import { ActivitiesService } from './activities/activities.service';
import { TagsController } from './tags/tags.controller';
import { TagsService } from './tags/tags.service';

@Module({
  controllers: [
    CrmOverviewController,
    CustomersController,
    NotesController,
    ActivitiesController,
    TagsController,
  ],
  providers: [
    CustomersService,
    NotesService,
    ActivitiesService,
    TagsService,
  ],
  exports: [CustomersService],
})
export class CrmModule {}

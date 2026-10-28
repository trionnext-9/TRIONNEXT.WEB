import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { CatalogService } from './catalog.service';

class ListEventsQuery extends createZodDto(
  z.object({
    status: z.enum(['open', 'nearly_full', 'coming_soon', 'full', 'closed']).optional(),
    eventType: z.string().max(40).optional(),
    province: z.string().max(80).optional(),
    q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    cursor: z.string().max(200).optional(),
  }),
) {}

class ListRentalsQuery extends createZodDto(
  z.object({
    type: z.enum(['CAMERA', 'LENS', 'PHONE', 'ACCESSORY_KIT']).optional(),
    brand: z.string().max(40).optional(),
  }),
) {}

class ListResaleQuery extends createZodDto(
  z.object({
    event: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }),
) {}

class SearchQuery extends createZodDto(z.object({ q: z.string().max(100).default('') })) {}

@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('home')
  home() {
    return this.catalog.home();
  }

  @Get('events')
  listEvents(@Query() query: ListEventsQuery) {
    return this.catalog.listEvents(query);
  }

  @Get('events/:slug')
  getEvent(@Param('slug') slug: string) {
    return this.catalog.getEvent(slug);
  }

  @Get('rentals/products')
  listRentals(@Query() query: ListRentalsQuery) {
    return this.catalog.listRentals(query);
  }

  @Get('rentals/products/:slug')
  getRental(@Param('slug') slug: string) {
    return this.catalog.getRental(slug);
  }

  @Get('resale/listings')
  listResale(@Query() query: ListResaleQuery) {
    return this.catalog.listResale({ eventSlug: query.event, limit: query.limit });
  }

  @Get('resale/listings/:id')
  getResale(@Param('id') id: string) {
    return this.catalog.getResale(id);
  }

  @Get('search')
  search(@Query() query: SearchQuery) {
    return this.catalog.search(query.q);
  }

  /** ค่าที่หน้าเว็บต้องแสดง (ค่าธรรมเนียม/เพดานราคา) อ่านจาก System Settings ไม่ hard-code ที่ FE */
  @Get('settings/public')
  publicSettings() {
    return this.catalog.publicSettings();
  }

  @Get('content/faq')
  faq() {
    return this.catalog.faq();
  }
}

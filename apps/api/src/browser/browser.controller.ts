import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { CreateSiteDto } from './dto/create-site.dto';
import { CreateVisitDto } from './dto/create-visit.dto';
import { BrowserService } from './browser.service';

@Controller()
export class BrowserController {
  constructor(private readonly browser: BrowserService) {}

  @Get('people')
  listPeople() {
    return this.browser.listPeople();
  }

  @Get('sites')
  findSite(@Query('address') address: string) {
    return this.browser.findSite(address);
  }

  @Get('search')
  search(@Query('q') query: string) {
    return this.browser.search(query);
  }

  @Get('history')
  history(@Query('person') person: string) {
    return this.browser.history(person);
  }

  @Post('visits')
  @HttpCode(201)
  recordVisit(@Body() visit: CreateVisitDto) {
    return this.browser.recordVisit(visit);
  }

  @Post('sites')
  @HttpCode(201)
  publish(@Body() site: CreateSiteDto) {
    return this.browser.publish(site);
  }
}

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BrowserController } from './browser.controller';
import { BrowserService } from './browser.service';
import { Person, PersonSchema } from './schemas/person.schema';
import { Site, SiteSchema } from './schemas/site.schema';
import { Visit, VisitSchema } from './schemas/visit.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Person.name, schema: PersonSchema },
      { name: Site.name, schema: SiteSchema },
      { name: Visit.name, schema: VisitSchema },
    ]),
  ],
  controllers: [BrowserController],
  providers: [BrowserService],
})
export class BrowserModule {}

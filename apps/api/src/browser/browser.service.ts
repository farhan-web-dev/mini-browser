import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateSiteDto } from './dto/create-site.dto';
import { CreateVisitDto } from './dto/create-visit.dto';
import { pageSearchText, sanitizePageHtml } from './sanitize-page';
import { Person } from './schemas/person.schema';
import { Site } from './schemas/site.schema';
import { Visit } from './schemas/visit.schema';

@Injectable()
export class BrowserService {
  constructor(
    @InjectModel(Person.name) private readonly people: Model<Person>,
    @InjectModel(Site.name) private readonly sites: Model<Site>,
    @InjectModel(Visit.name) private readonly visits: Model<Visit>,
  ) {}

  listPeople() {
    return this.people.find().sort({ name: 1 }).select('name').lean();
  }

  async findSite(address: string) {
    const site = await this.sites.findOne({ address: this.normalize(address) }).lean();
    return { site };
  }

  async search(query: string) {
    const q = query?.trim();
    if (!q) return { results: [] };
    const results = await this.sites
      .find({ $text: { $search: q } }, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' }, address: 1 })
      .limit(30)
      .lean();
    return {
      results: results.map(({ address, title, author, searchText }) => ({
        address,
        title,
        author,
        snippet: searchText.slice(0, 220),
      })),
    };
  }

  async history(person: string) {
    if (!person?.trim()) return { visits: [] };
    const visits = await this.visits
      .find({ person: person.trim() })
      .sort({ createdAt: -1, _id: -1 })
      .limit(200)
      .lean();
    return { visits };
  }

  async recordVisit(input: CreateVisitDto) {
    const person = await this.people.findOne({ name: input.person }).lean();
    if (!person) throw new NotFoundException('Choose a known browser profile.');
    return this.visits.create({
      ...input,
      address: this.normalize(input.address),
    });
  }

  async publish(input: CreateSiteDto) {
    const address = this.normalize(input.address);
    if (await this.sites.exists({ address })) {
      throw new ConflictException('That address is already published.');
    }

    const person = await this.people.findOne({ name: input.author }).lean();
    if (!person) throw new NotFoundException('Choose a known publisher.');

    const html = sanitizePageHtml(input.html);
    const searchText = pageSearchText(html);

    try {
      const site = await this.sites.create({
        address,
        title: input.title.trim(),
        html,
        author: input.author,
        searchText: `${input.title.trim()} ${searchText}`.trim(),
      });
      return { site };
    } catch (error) {
      if (this.isDuplicateKey(error)) {
        throw new ConflictException('That address is already published.');
      }
      throw error;
    }
  }

  private normalize(address: string) {
    const normalized = address?.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!normalized || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+zz$/.test(normalized)) {
      throw new BadRequestException('Address must be a .zz domain, such as tidepool.zz.');
    }
    return normalized;
  }

  private isDuplicateKey(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error &&
      error.code === 11000;
  }
}

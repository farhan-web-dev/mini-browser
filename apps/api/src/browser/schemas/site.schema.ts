import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Site {
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  address!: string;

  @Prop({ type: String, required: true, trim: true, maxlength: 120 })
  title!: string;

  @Prop({ type: String, required: true, maxlength: 30000 })
  html!: string;

  @Prop({ type: String, required: true, trim: true })
  author!: string;

  @Prop({ type: String, required: true })
  searchText!: string;
}

export type SiteDocument = HydratedDocument<Site>;
export const SiteSchema = SchemaFactory.createForClass(Site);
SiteSchema.index({ title: 'text', searchText: 'text' });

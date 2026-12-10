import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Visit {
  @Prop({ type: String, required: true, index: true })
  person!: string;

  @Prop({ type: String, required: true, lowercase: true, trim: true, index: true })
  address!: string;

  @Prop({ type: String, required: true, enum: ['typed', 'link', 'history', 'search', 'back', 'forward'] })
  via!: string;

  @Prop({ type: String, required: true, enum: ['shown', 'nowhere'] })
  outcome!: string;

  @Prop({ type: String, unique: true, sparse: true })
  seedKey?: string;
}

export type VisitDocument = HydratedDocument<Visit>;
export const VisitSchema = SchemaFactory.createForClass(Visit);
VisitSchema.index({ person: 1, createdAt: -1 });

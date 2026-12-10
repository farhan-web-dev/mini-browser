import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateVisitDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  person!: string;

  @IsString()
  @MaxLength(253)
  @Matches(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+zz$/i)
  address!: string;

  @IsString()
  @IsIn(['typed', 'link', 'history', 'search', 'back', 'forward'])
  via!: string;

  @IsString()
  @IsIn(['shown', 'nowhere'])
  outcome!: string;
}

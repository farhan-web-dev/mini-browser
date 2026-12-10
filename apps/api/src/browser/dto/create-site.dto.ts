import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateSiteDto {
  @IsString()
  @Matches(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+zz$/i, {
    message: 'Address must be a .zz domain, such as tidepool.zz',
  })
  address!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(30000)
  html!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  author!: string;
}

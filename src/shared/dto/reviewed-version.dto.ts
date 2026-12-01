import { Type } from 'class-transformer';
import { IsDate, IsOptional } from 'class-validator';

export class ReviewedVersionDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  updatedAt?: Date;
}

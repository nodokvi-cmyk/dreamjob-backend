import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ReviewedVersionDto } from '../../shared/dto/reviewed-version.dto.js';
import { trim } from '../../shared/transforms/string.transforms.js';

export class RejectPublicationDto extends ReviewedVersionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';
import { ReviewedVersionDto } from '../../shared/dto/reviewed-version.dto.js';
import { trim } from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';

export class RejectPublicationDto extends ReviewedVersionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxTextLength(1000)
  reason?: string;
}

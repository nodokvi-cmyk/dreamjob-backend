import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { trim } from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { NoBrandName } from '../../shared/validation/no-brand-name.js';
import { PHONE_PATTERN, PHONE_MESSAGE } from '../../shared/validation/phone.js';

export class DirectorDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxTextLength(128)
  @NoBrandName()
  fullName!: string;

  @IsOptional()
  @Transform((params) => (params.value === null ? '' : trim(params)))
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string;
}

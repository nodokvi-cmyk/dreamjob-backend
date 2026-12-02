import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxDate,
} from 'class-validator';
import { trim } from '../../shared/transforms/string.transforms.js';
import { NoBrandName } from '../../shared/validation/no-brand-name.js';
import { AccountEmail } from '../../shared/validation/account-email.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { PHONE_PATTERN, PHONE_MESSAGE } from '../../shared/validation/phone.js';

export class CreateUserDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxTextLength(64)
  @NoBrandName()
  firstName!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxTextLength(64)
  @NoBrandName()
  lastName!: string;

  @AccountEmail()
  email!: string;

  @Type(() => Date)
  @IsDate()
  @MaxDate(() => new Date())
  birthDate!: Date;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string;
}

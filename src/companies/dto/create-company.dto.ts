import { PickType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { trim, trimEach } from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';
import { NoBrandName } from '../../shared/validation/no-brand-name.js';
import { DirectorDto } from './director.dto.js';

export class CreateCompanyDto extends PickType(CreateUserDto, [
  'email',
  'phone',
]) {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxTextLength(128)
  @NoBrandName()
  companyName!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxTextLength(128)
  location?: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxTextLength(2000)
  description!: string;

  @IsOptional()
  @ValidateIf((_: unknown, value: unknown) => value !== '')
  @Transform(trim)
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxTextLength(256)
  website?: string;

  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(64, { each: true })
  operatingCities?: string[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DirectorDto)
  director?: DirectorDto | null;
}

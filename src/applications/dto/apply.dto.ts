import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import {
  toBoolean,
  trimMultipartText,
} from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { MaxWords } from '../../shared/validation/max-words.js';
import {
  MAX_APPLICATION_MESSAGE_LENGTH,
  MAX_APPLICATION_MESSAGE_WORDS,
} from '../schema/application.schema.js';

export class ApplyDto {
  @IsOptional()
  @Transform(trimMultipartText)
  @IsString()
  @MaxTextLength(MAX_APPLICATION_MESSAGE_LENGTH)
  @MaxWords(MAX_APPLICATION_MESSAGE_WORDS)
  message?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  useProfileCv?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  keepPrevious?: boolean;
}

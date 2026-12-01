import { Transform } from 'class-transformer';
import { IsMongoId, IsOptional, IsString } from 'class-validator';
import { trim } from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { MaxWords } from '../../shared/validation/max-words.js';
import {
  MAX_INVITATION_MESSAGE_LENGTH,
  MAX_INVITATION_MESSAGE_WORDS,
} from '../schema/invitation.schema.js';

export class CreateInvitationDto {
  @IsMongoId()
  vacancyId: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxTextLength(MAX_INVITATION_MESSAGE_LENGTH)
  @MaxWords(MAX_INVITATION_MESSAGE_WORDS)
  message?: string;
}

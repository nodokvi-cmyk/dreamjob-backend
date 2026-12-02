import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';
import { trim } from '../../shared/transforms/string.transforms.js';
import { MaxTextLength } from '../../shared/validation/max-text-length.js';
import { MaxWords } from '../../shared/validation/max-words.js';
import {
  MAX_INVITATION_MESSAGE_LENGTH,
  MAX_INVITATION_MESSAGE_WORDS,
} from '../schema/invitation.schema.js';
import { IsObjectId } from '../../shared/validation/object-id.js';

export class CreateInvitationDto {
  @IsObjectId()
  vacancyId: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxTextLength(MAX_INVITATION_MESSAGE_LENGTH)
  @MaxWords(MAX_INVITATION_MESSAGE_WORDS)
  message?: string;
}

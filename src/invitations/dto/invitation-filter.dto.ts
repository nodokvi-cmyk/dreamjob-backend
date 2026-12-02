import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationDto } from '../../shared/dto/pagination.dto.js';
import {
  InvitationStatus,
  USER_VISIBLE_INVITATION_STATUSES,
} from '../schema/invitation.schema.js';
import { IsObjectId } from '../../shared/validation/object-id.js';

class InvitationListFilterDto extends PaginationDto {
  @IsOptional()
  @IsObjectId()
  vacancyId?: string;
}

export class SentInvitationsFilterDto extends InvitationListFilterDto {
  @IsOptional()
  @IsEnum(InvitationStatus)
  status?: InvitationStatus;
}

export class MyInvitationsFilterDto extends InvitationListFilterDto {
  @IsOptional()
  @IsIn(USER_VISIBLE_INVITATION_STATUSES)
  status?: (typeof USER_VISIBLE_INVITATION_STATUSES)[number];

  @IsOptional()
  @IsObjectId()
  focus?: string;
}

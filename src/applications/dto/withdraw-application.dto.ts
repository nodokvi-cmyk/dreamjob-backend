import { IsEnum, IsOptional } from 'class-validator';
import { ApplicationStatus } from '../schema/application.schema.js';

export class WithdrawApplicationDto {
  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;
}

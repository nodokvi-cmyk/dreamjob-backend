import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { JobCategory } from '../../shared/categories/job-category.js';
import { PaginationDto } from '../../shared/dto/pagination.dto.js';
import {
  emptyToUndefined,
  trim,
  trimToUndefined,
} from '../../shared/transforms/string.transforms.js';
import {
  ADMIN_VACANCY_VIEW_STATUSES,
  Currency,
  EmploymentType,
  VACANCY_VIEW_STATUSES,
  WorkMode,
} from '../schema/vacancy.schema.js';
import type {
  AdminVacancyViewStatus,
  VacancyViewStatus,
} from '../schema/vacancy.schema.js';
import { IsObjectId } from '../../shared/validation/object-id.js';

export const VACANCY_SORTS = [
  'date',
  '-date',
  'salary',
  '-salary',
  'deadline',
  '-deadline',
] as const;

export type VacancySort = (typeof VACANCY_SORTS)[number];

export class VacancyFilterDto extends PaginationDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  q?: string;

  @IsOptional()
  @Transform(trimToUndefined)
  @IsEnum(JobCategory)
  category?: JobCategory;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(128)
  location?: string;

  @IsOptional()
  @IsEnum(WorkMode)
  workMode?: WorkMode;

  @IsOptional()
  @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  salaryMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  salaryMax?: number;

  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @IsOptional()
  @IsIn(VACANCY_SORTS)
  sort?: VacancySort;
}

export const VACANCY_PERIODS = ['open', 'past'] as const;

export type VacancyPeriod = (typeof VACANCY_PERIODS)[number];

export class PublicVacanciesFilterDto extends VacancyFilterDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsObjectId()
  companyId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(VACANCY_PERIODS)
  period?: VacancyPeriod;
}

export class OwnVacanciesFilterDto extends VacancyFilterDto {
  @IsOptional()
  @IsIn(VACANCY_VIEW_STATUSES)
  status?: VacancyViewStatus;
}

export class AdminVacanciesFilterDto extends VacancyFilterDto {
  @IsOptional()
  @IsIn(ADMIN_VACANCY_VIEW_STATUSES)
  status?: AdminVacancyViewStatus;

  @IsOptional()
  @IsObjectId()
  companyId?: string;
}

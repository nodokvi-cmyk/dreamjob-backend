import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { uploadFilePipe, uploadLimits } from '../aws-s3/upload-file.js';
import { OptionalAuthGuard } from '../guards/optional-auth.guard.js';
import { OptionalViewer } from '../shared/decorators/optional-viewer.decorator.js';
import type { Viewer } from '../shared/types/viewer.js';
import { IsAuthGuard } from '../guards/is-auth.guard.js';
import { AllowPasswordSetup } from '../shared/decorators/allow-password-setup.decorator.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { AccountId } from '../shared/decorators/account-id.decorator.js';
import { AccountRole } from '../shared/decorators/account-role.decorator.js';
import { Roles } from '../shared/decorators/roles.decorator.js';
import { ChangePasswordDto } from '../shared/dto/change-password.dto.js';
import { IsValidMongoIdDto } from '../shared/dto/is-valid-mongo-id.dto.js';
import { PaginationDto } from '../shared/dto/pagination.dto.js';
import { ReviewedVersionDto } from '../shared/dto/reviewed-version.dto.js';
import { withPublicCache } from '../shared/http/public-cache.js';
import { publicReadThrottle } from '../shared/throttle/public-read-throttle.js';
import { strictThrottle } from '../shared/throttle/strict-throttle.js';
import { Throttle } from '../shared/throttle/throttle.decorator.js';
import { uploadThrottle } from '../shared/throttle/upload-throttle.js';
import { AuthRole } from '../shared/types/auth-role.js';
import { CompaniesService } from './companies.service.js';
import { ChoosePlanDto } from './dto/choose-plan.dto.js';
import { CompanyFilterDto } from './dto/company-filter.dto.js';
import { UpdateCompanyDto } from './dto/update-company.dto.js';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @UseGuards(IsAuthGuard, RolesGuard)
  @Roles(AuthRole.ADMIN)
  async findAll(@Query() paginationDto: PaginationDto) {
    const result = await this.companiesService.findAll(paginationDto);

    return {
      ...result,
      items: result.items.map((company) =>
        this.companiesService.toResponse(company),
      ),
    };
  }

  @Get('public')
  @Throttle(publicReadThrottle)
  listPublic(@Query() filter: CompanyFilterDto) {
    return this.companiesService.listPublic(filter);
  }

  @Get('top-rated')
  listTopRated(@Res({ passthrough: true }) response: Response) {
    return withPublicCache(response, () =>
      this.companiesService.listTopRated(),
    );
  }

  @Get(':id/profile')
  @Throttle(publicReadThrottle)
  @UseGuards(OptionalAuthGuard)
  getPublicProfile(
    @Param() { id }: IsValidMongoIdDto,
    @OptionalViewer() viewer: Viewer | null,
  ) {
    return this.companiesService.getPublicProfile(id, viewer);
  }

  @Get(':id')
  @UseGuards(IsAuthGuard, RolesGuard)
  async findOne(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
  ) {
    this.assertSelfOrAdmin(id, accountId, accountRole);
    return this.companiesService.toResponse(
      await this.companiesService.findOne(id),
    );
  }

  @Patch(':id/approve')
  @UseGuards(IsAuthGuard, RolesGuard)
  @Roles(AuthRole.ADMIN)
  async approve(
    @Param() { id }: IsValidMongoIdDto,
    @Body() { updatedAt }: ReviewedVersionDto,
  ) {
    return this.companiesService.toResponse(
      await this.companiesService.approve(id, updatedAt),
    );
  }

  @Patch(':id/revoke')
  @UseGuards(IsAuthGuard, RolesGuard)
  @Roles(AuthRole.ADMIN)
  async revoke(@Param() { id }: IsValidMongoIdDto) {
    return this.companiesService.toResponse(
      await this.companiesService.revoke(id),
    );
  }

  @Patch(':id')
  @UseGuards(IsAuthGuard, RolesGuard)
  async update(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
    @Body() updateCompanyDto: UpdateCompanyDto,
  ) {
    this.assertSelf(id, accountId, accountRole);
    return this.companiesService.toResponse(
      await this.companiesService.update(id, updateCompanyDto),
    );
  }

  @Patch(':id/plan')
  @UseGuards(IsAuthGuard, RolesGuard)
  @Throttle(strictThrottle)
  async choosePlan(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
    @Body() _choosePlanDto: ChoosePlanDto,
  ) {
    this.assertSelf(id, accountId, accountRole);
    return this.companiesService.toResponse(
      await this.companiesService.chooseFreePlan(id),
    );
  }

  @Patch(':id/logo')
  @UseGuards(IsAuthGuard, RolesGuard)
  @Throttle(uploadThrottle)
  @UseInterceptors(FileInterceptor('logo', { limits: uploadLimits }))
  setLogo(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
    @UploadedFile(uploadFilePipe) file: Express.Multer.File,
  ) {
    this.assertSelf(id, accountId, accountRole);
    return this.companiesService.setLogo(id, file);
  }

  @Delete(':id/logo')
  @UseGuards(IsAuthGuard, RolesGuard)
  removeLogo(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
  ) {
    this.assertSelf(id, accountId, accountRole);
    return this.companiesService.removeLogo(id);
  }

  @Patch(':id/password')
  @AllowPasswordSetup()
  @UseGuards(IsAuthGuard, RolesGuard)
  @Throttle(strictThrottle)
  async changePassword(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    this.assertSelf(id, accountId, accountRole);
    await this.companiesService.changePassword(id, changePasswordDto);

    return { message: 'Password updated' };
  }

  @Delete(':id')
  @UseGuards(IsAuthGuard, RolesGuard)
  async remove(
    @Param() { id }: IsValidMongoIdDto,
    @AccountId() accountId: string,
    @AccountRole() accountRole: AuthRole,
  ) {
    this.assertSelfOrAdmin(id, accountId, accountRole);
    return this.companiesService.toResponse(
      await this.companiesService.remove(id),
    );
  }

  private assertSelf(
    id: string,
    accountId: string,
    accountRole: AuthRole,
  ): void {
    if (accountRole !== AuthRole.COMPANY || accountId !== id) {
      throw new ForbiddenException('No permission');
    }
  }

  private assertSelfOrAdmin(
    id: string,
    accountId: string,
    accountRole: AuthRole,
  ): void {
    if (accountRole === AuthRole.ADMIN) return;
    this.assertSelf(id, accountId, accountRole);
  }
}

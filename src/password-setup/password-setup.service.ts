import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Company } from '../companies/schema/company.schema.js';
import { AuthRole, authRoleByUserRole } from '../shared/types/auth-role.js';
import { User, UserRole } from '../users/schema/user.schema.js';

export type AccountState = 'active' | 'locked' | 'gone';

const HAS_LOGIN = {
  $or: [
    { $ne: [{ $type: '$password' }, 'missing'] },
    { $ne: [{ $type: '$googleId' }, 'missing'] },
  ],
};

@Injectable()
export class PasswordSetupService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Company.name) private readonly companyModel: Model<Company>,
  ) {}

  async accountState(
    accountId: string,
    accountRole: AuthRole,
  ): Promise<AccountState> {
    const match = { $match: { _id: new Types.ObjectId(accountId) } };

    if (accountRole === AuthRole.COMPANY) {
      const [company] = await this.companyModel.aggregate<{
        hasLogin: boolean;
      }>([match, { $project: { hasLogin: HAS_LOGIN } }]);
      if (!company) return 'gone';

      return company.hasLogin ? 'active' : 'locked';
    }

    const [user] = await this.userModel.aggregate<{
      role: UserRole;
      hasLogin: boolean;
    }>([match, { $project: { role: 1, hasLogin: HAS_LOGIN } }]);
    if (!user || authRoleByUserRole[user.role] !== accountRole) return 'gone';

    return user.hasLogin ? 'active' : 'locked';
  }
}

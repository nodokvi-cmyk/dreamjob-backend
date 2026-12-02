import { IsObjectId } from '../validation/object-id.js';

export class IsValidMongoIdDto {
  @IsObjectId()
  id!: string;
}

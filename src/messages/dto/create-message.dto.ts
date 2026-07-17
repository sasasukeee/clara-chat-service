import { IsIn, IsString, MaxLength } from 'class-validator';

export class CreateMessageDto {
  @IsIn(['user', 'system'])
  role: 'user' | 'system';

  @IsString()
  @MaxLength(8000)
  content: string;
}

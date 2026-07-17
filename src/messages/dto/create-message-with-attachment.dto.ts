import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateMessageWithAttachmentDto {
  @IsOptional()
  @IsIn(['user', 'system', 'ai'])
  role?: 'user' | 'system' | 'ai';

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  content?: string;
}

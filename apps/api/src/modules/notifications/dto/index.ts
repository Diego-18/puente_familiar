import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean } from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Optional } from '../../../common/utils/optional';
import { MOVEMENT_TYPES } from '../../ledger/movements.types';
import type { NotificationView } from '../notifications.service';

/** La query llega como texto: solo `true` y `false` se convierten. */
const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true') return true;
  return value === 'false' ? false : value;
};

export class QueryNotificationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false })
  @Optional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'Debe ser true o false' })
  unreadOnly = false;
}

export class UpdateNotificationDto {
  @ApiProperty({ enum: [true] })
  @Equals(true, { message: 'Solo puede marcarse como leído' })
  read!: true;
}

export class NotificationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) fundId!: string | null;
  @ApiProperty({ enum: MOVEMENT_TYPES }) type!: NotificationView['type'];
  @ApiProperty({ maxLength: 280 }) message!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty() read!: boolean;

  static from(notification: NotificationView): NotificationResponseDto {
    return Object.assign(new NotificationResponseDto(), notification);
  }
}

export class NotificationListResponseDto {
  @ApiProperty({ type: [NotificationResponseDto] }) data!: NotificationResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}

export class UnreadCountResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 }) unread!: number;
}

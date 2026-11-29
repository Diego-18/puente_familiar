import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentSession } from '../../common/auth/decorators';
import { ApiProblems } from '../../common/swagger/api-problems';
import type { AuthenticatedSession } from '../auth/auth.service';
import {
  NotificationListResponseDto,
  NotificationResponseDto,
  QueryNotificationsDto,
  UnreadCountResponseDto,
  UpdateNotificationDto,
} from './dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Mis avisos' })
  @ApiOkResponse({ type: NotificationListResponseDto })
  @ApiProblems(401, 422)
  async findAll(
    @Query() query: QueryNotificationsDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<NotificationListResponseDto> {
    const { items, meta } = await this.notifications.list(session.user.id, query);
    return { data: items.map((item) => NotificationResponseDto.from(item)), meta };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Número de avisos sin leer' })
  @ApiOkResponse({ type: UnreadCountResponseDto })
  @ApiProblems(401)
  async unreadCount(
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<UnreadCountResponseDto> {
    return { unread: await this.notifications.unreadCount(session.user.id) };
  }

  @Patch(':notificationId')
  @ApiOperation({ summary: 'Marcar un aviso como leído' })
  @ApiOkResponse({ type: NotificationResponseDto })
  @ApiProblems(400, 401, 404, 422)
  async markRead(
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
    // El cuerpo solo admite `read: true`; lo comprueba el `ValidationPipe`.
    @Body() _body: UpdateNotificationDto,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<NotificationResponseDto> {
    return NotificationResponseDto.from(
      await this.notifications.markRead(session.user.id, notificationId),
    );
  }
}

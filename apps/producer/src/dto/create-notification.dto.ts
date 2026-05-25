import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsObject, IsOptional, IsString, IsUUID } from "class-validator";

export class CreateNotificationDto {
  @ApiPropertyOptional({ description: "Client supplied idempotency key. UUID v4 is recommended." })
  @IsOptional()
  @IsUUID()
  eventId?: string;

  @ApiPropertyOptional({ description: "Telegram chat id. Falls back to TELEGRAM_DEFAULT_CHAT_ID." })
  @IsOptional()
  @IsString()
  chatId?: string;

  @ApiProperty({ example: "Order paid" })
  @IsString()
  title!: string;

  @ApiProperty({ example: "Order #42 was paid successfully" })
  @IsString()
  message!: string;

  @ApiPropertyOptional({ example: { orderId: 42 } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

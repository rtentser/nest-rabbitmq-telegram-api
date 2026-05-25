import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiAcceptedResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { NotificationEvent } from "@app/contracts";
import { CreateNotificationDto } from "./dto/create-notification.dto";
import { RabbitmqProducerService } from "./rabbitmq-producer.service";

@ApiTags("notifications")
@Controller("notifications")
export class ProducerController {
  constructor(private readonly producer: RabbitmqProducerService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Publish Telegram notification event to RabbitMQ" })
  @ApiAcceptedResponse({ description: "Event accepted and confirmed by RabbitMQ" })
  publish(@Body() dto: CreateNotificationDto): Promise<NotificationEvent> {
    return this.producer.publishNotification(dto);
  }
}

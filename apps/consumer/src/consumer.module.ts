import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { RabbitmqConsumerService } from "./rabbitmq-consumer.service";
import { TelegramService } from "./telegram.service";

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  providers: [RabbitmqConsumerService, TelegramService],
})
export class ConsumerModule {}

import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ProducerController } from "./producer.controller";
import { RabbitmqProducerService } from "./rabbitmq-producer.service";

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [ProducerController],
  providers: [RabbitmqProducerService],
})
export class ProducerModule {}

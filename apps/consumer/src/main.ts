import { NestFactory } from "@nestjs/core";
import { ConsumerModule } from "./consumer.module";

async function bootstrap(): Promise<void> {
  await NestFactory.createApplicationContext(ConsumerModule);
}

void bootstrap();

import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ProducerModule } from "./producer.module";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(ProducerModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const config = new DocumentBuilder()
    .setTitle("RabbitMQ Telegram Producer API")
    .setDescription("Publishes idempotent notification events to RabbitMQ")
    .setVersion("1.0")
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("docs", app, document);

  const port = Number(process.env.PRODUCER_PORT ?? 3000);
  await app.listen(port);
}

void bootstrap();

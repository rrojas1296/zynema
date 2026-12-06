import { Injectable, StreamableFile } from "@nestjs/common";
import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import type { Response } from "express";
import { map } from "rxjs";

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(
      map((data: unknown) => {
        if (data instanceof StreamableFile || response.headersSent || response.statusCode === 204)
          return data;
        return {
          message: "OK",
          status: response.statusCode,
          data:
            data === undefined
              ? null
              : (JSON.parse(
                  JSON.stringify(data, (_, value: unknown) =>
                    typeof value === "bigint" ? value.toString() : value,
                  ),
                ) as unknown),
        };
      }),
    );
  }
}

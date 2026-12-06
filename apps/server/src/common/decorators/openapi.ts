import { applyDecorators } from "@nestjs/common";
import { ApiBody, ApiQuery } from "@nestjs/swagger";
import { z } from "zod";

type BodySchema = Extract<Parameters<typeof ApiBody>[0], { schema: unknown }>["schema"];
type SchemaObject = Exclude<BodySchema, { $ref: string }>;
function schema(input: z.ZodType): SchemaObject {
  const result = z.toJSONSchema(input, {
    target: "openapi-3.0",
    unrepresentable: "any",
    io: "input",
  });
  return result as SchemaObject;
}
export function DocumentedBody(input: z.ZodType) {
  return ApiBody({ schema: schema(input) });
}
export function DocumentedQuery(input: z.ZodType) {
  const result = schema(input);
  return applyDecorators(
    ...Object.entries(result.properties ?? {}).map(([name, property]) =>
      ApiQuery({ name, required: result.required?.includes(name) ?? false, schema: property }),
    ),
  );
}

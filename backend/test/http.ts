import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { handler } from "../src/index.js";

export type RequestOptions = {
  body?: string | null;
  cookie?: string;
  cookies?: CommonEvent["cookies"];
  headers?: CommonEvent["headers"];
  query?: Record<string, string>;
};

function makeEvent(
  path: string,
  method: string,
  options: RequestOptions,
): CommonEvent {
  return {
    path,
    method,
    body: options.body ?? null,
    pathParameters: undefined,
    queryStringParameters: options.query ?? {},
    headers: {
      ...(method === "POST" || method === "PUT" || method === "DELETE"
        ? { "X-Requested-With": "XMLHttpRequest" }
        : {}),
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...options.headers,
    },
    cookies: options.cookies ?? {},
    version: "commonEvent",
  };
}

export async function send(
  path: string,
  method: string,
  options: RequestOptions = {},
): Promise<APIGatewayProxyStructuredResultV2> {
  return handler(makeEvent(path, method, options));
}

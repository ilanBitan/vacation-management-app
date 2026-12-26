import "reflect-metadata";
import {
  APIGatewayProxyStructuredResultV2,
  Context,
  LambdaEvent,
  loadEnv,
  startDevServer,
  Response,
} from "commoneventframework";
import { validateStartupEnvironment } from "./config/env.js";
import { mapErrorResponse } from "./errors/errorResponse.js";

const envReady = loadEnv();
validateStartupEnvironment();

export async function handler(
  _event: LambdaEvent,
  _context: Context,
): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    await envReady;
    return new Response(401, {
      error: {
        code: "UNAUTHORIZED",
        message: "Not logged in",
      },
    });
  } catch (error) {
    return mapErrorResponse(error);
  }
}

if (process.argv.includes("--local")) {
  startDevServer(handler);
}

import {
  buildCommonEvent,
  getRouteConfig,
  Response,
  resolveHandlerRef,
} from "commoneventframework";
import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import type { LambdaEvent } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { authenticateRequest } from "./authenticate.js";
import { assertCsrfHeader } from "./csrf.js";
import { requireRole } from "./requireRole.js";
import type { User, UserRole } from "../entities/User.js";
import { AppError } from "../errors/AppError.js";

type RouteFunction = (
  input: unknown,
  event: CommonEvent,
  user?: User,
) => object | Promise<object>;

const publicRoutes = new Set(["POST /auth/login", "POST /auth/logout"]);
// Routes that are not listed here are open to any logged-in user.
const routeRoles = new Map<string, UserRole>([
  ["handlers/requests#create", "REQUESTER"],
  ["handlers/requests#mine", "REQUESTER"],
  ["handlers/requests#update", "REQUESTER"],
  ["handlers/requests#cancel", "REQUESTER"],
]);
const publicDocumentationRoutes = new Set(["/doc", "/doc/spec"]);

function rootYamlPath(): string {
  const besideBundle = resolve(__dirname, "root.yaml");
  return existsSync(besideBundle)
    ? besideBundle
    : resolve(__dirname, "../root.yaml");
}

function isApiResponse(
  value: unknown,
): value is APIGatewayProxyStructuredResultV2 {
  return (
    typeof value === "object" &&
    value !== null &&
    "statusCode" in value &&
    typeof value.statusCode === "number"
  );
}

function getHandler(ref: string): RouteFunction {
  const handler = resolveHandlerRef(ref);
  if (!handler) {
    throw new AppError(500, "HANDLER_NOT_FOUND", "Route handler not found");
  }
  return handler as RouteFunction;
}

export async function processRequest(
  event: LambdaEvent,
): Promise<APIGatewayProxyStructuredResultV2> {
  const commonEvent = buildCommonEvent(event, rootYamlPath());

  assertCsrfHeader(commonEvent);

  const isPublic = publicRoutes.has(
    `${commonEvent.method.toUpperCase()} ${commonEvent.path}`,
  );
  const user = isPublic ? undefined : await authenticateRequest(commonEvent);

  const routeConfig = getRouteConfig(commonEvent);
  if (!routeConfig?.handler) {
    throw new AppError(404, "NOT_FOUND", "Route not found");
  }

  if (
    routeConfig.handler.startsWith("__builtin__/") &&
    !publicDocumentationRoutes.has(commonEvent.path)
  ) {
    throw new AppError(404, "NOT_FOUND", "Route not found");
  }

  // Checked before parsing, so a wrong role gets 403 whatever it sends.
  const role = routeRoles.get(routeConfig.handler);
  if (user && role) {
    requireRole(user, role);
  }

  const parser = routeConfig.inputParser
    ? getHandler(routeConfig.inputParser)
    : undefined;
  const input = parser ? await parser(commonEvent, commonEvent, user) : {};
  if (input instanceof Response || isApiResponse(input)) {
    return input;
  }

  const result = await getHandler(routeConfig.handler)(
    input,
    commonEvent,
    user,
  );
  if (isApiResponse(result)) {
    return result;
  }
  if (typeof result !== "object" || result === null) {
    throw new Error("Route handler returned an invalid response");
  }
  return new Response(200, result);
}

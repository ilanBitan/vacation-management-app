import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import {
  listNotifications,
  readAllNotifications,
  readNotification,
} from "../services/notificationService.js";
import { requireUser } from "./input.js";

export async function list(
  _input: unknown,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  return new Response(200, await listNotifications(requireUser(user).id));
}

export async function read(
  _input: unknown,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  await readNotification(requireUser(user).id, id);
  return new Response(200, {});
}

export async function readAll(
  _input: unknown,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  await readAllNotifications(requireUser(user).id);
  return new Response(200, {});
}

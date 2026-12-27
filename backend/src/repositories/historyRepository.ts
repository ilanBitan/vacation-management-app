import type { EntityManager } from "typeorm";
import { RequestHistory } from "../entities/RequestHistory.js";

// Oldest first, with the actor name in the same query. Only the id and name of
// the user are read.
export function findHistory(
  manager: EntityManager,
  requestId: string,
): Promise<RequestHistory[]> {
  return manager
    .createQueryBuilder(RequestHistory, "entry")
    .innerJoin("entry.actor", "actor")
    .addSelect(["actor.id", "actor.name"])
    .where("entry.requestId = :requestId", { requestId })
    .orderBy("entry.createdAt", "ASC")
    .addOrderBy("entry.id", "ASC")
    .getMany();
}

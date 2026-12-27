import { initializeDataSource } from "../data-source.js";
import { User } from "../entities/User.js";

export async function findUserByEmail(email: string): Promise<User | null> {
  const dataSource = await initializeDataSource();
  return dataSource.getRepository(User).findOneBy({ email });
}

export async function findUserById(id: string): Promise<User | null> {
  const dataSource = await initializeDataSource();
  return dataSource.getRepository(User).findOneBy({ id });
}

export async function findRequesters(): Promise<Pick<User, "id" | "name">[]> {
  const dataSource = await initializeDataSource();
  return dataSource.getRepository(User).find({
    select: { id: true, name: true },
    where: { role: "REQUESTER" },
    order: { name: "ASC", id: "ASC" },
  });
}

export async function findValidators(): Promise<Pick<User, "id">[]> {
  const dataSource = await initializeDataSource();
  return dataSource
    .getRepository(User)
    .find({ select: { id: true }, where: { role: "VALIDATOR" } });
}

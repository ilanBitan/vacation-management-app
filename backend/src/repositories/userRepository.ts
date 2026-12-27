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

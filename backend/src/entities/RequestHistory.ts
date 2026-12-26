import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "./User.js";
import { VacationRequest } from "./VacationRequest.js";

@Entity({ name: "request_history" })
export class RequestHistory {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "request_id" })
  requestId!: string;

  @ManyToOne(() => VacationRequest)
  @JoinColumn({ name: "request_id" })
  request!: VacationRequest;

  @Column({ type: "uuid", name: "actor_id" })
  actorId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: "actor_id" })
  actor!: User;

  @Column({ type: "varchar", length: 50 })
  action!: string;

  @Column({ type: "jsonb" })
  details!: Record<string, unknown>;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}

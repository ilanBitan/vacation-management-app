import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1730000000000 implements MigrationInterface {
  name = "InitialSchema1730000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "btree_gist"');
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar(200) NOT NULL,
        "email" varchar(320) NOT NULL UNIQUE,
        "password_hash" varchar(255) NOT NULL,
        "role" varchar(20) NOT NULL CHECK ("role" IN ('REQUESTER', 'VALIDATOR')),
        "annual_allowance" integer NOT NULL DEFAULT 20,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "vacation_requests" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id"),
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "reason" text,
        "status" varchar(20) NOT NULL CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
        "decision_comment" text,
        "decided_by" uuid REFERENCES "users"("id"),
        "decided_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "vacation_end_date_after_start_date" CHECK ("end_date" >= "start_date"),
        CONSTRAINT "vacation_requests_no_overlap"
          EXCLUDE USING gist (
            "user_id" WITH =,
            daterange("start_date", "end_date", '[]') WITH &&
          ) WHERE ("status" IN ('PENDING', 'APPROVED'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "request_history" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "request_id" uuid NOT NULL REFERENCES "vacation_requests"("id"),
        "actor_id" uuid NOT NULL REFERENCES "users"("id"),
        "action" varchar(50) NOT NULL,
        "details" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id"),
        "request_id" uuid NOT NULL REFERENCES "vacation_requests"("id"),
        "message" text NOT NULL,
        "read_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(
      'CREATE INDEX "IDX_vacation_requests_status" ON "vacation_requests" ("status")',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_vacation_requests_user_id" ON "vacation_requests" ("user_id")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "notifications"');
    await queryRunner.query('DROP TABLE IF EXISTS "request_history"');
    await queryRunner.query('DROP TABLE IF EXISTS "vacation_requests"');
    await queryRunner.query('DROP TABLE IF EXISTS "users"');
  }
}

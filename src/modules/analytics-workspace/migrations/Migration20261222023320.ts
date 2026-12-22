import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222023320 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "analytics_export" ("id" text not null, "user_id" text not null, "name" text not null, "query" text not null, "since" text not null, "until" text not null, "status" text check ("status" in ('queued', 'running', 'ready', 'failed')) not null default 'queued', "attempts" integer not null default 0, "row_count" integer null, "error" text null, "warning" text null, "file_id" text null, "started_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "analytics_export_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_analytics_export_deleted_at" ON "analytics_export" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_analytics_export_user_created" ON "analytics_export" ("user_id", "created_at") WHERE deleted_at is null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_analytics_export_queued" ON "analytics_export" ("created_at") WHERE status = 'queued' and deleted_at is null;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_analytics_export_one_running" ON "analytics_export" ("status") WHERE status = 'running' and deleted_at is null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "analytics_export" cascade;`);
  }

}

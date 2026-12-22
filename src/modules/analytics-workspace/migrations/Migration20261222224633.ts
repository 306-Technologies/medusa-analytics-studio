import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222224633 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "analytics_export" add column if not exists "currency" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "analytics_export" drop column if exists "currency";`);
  }

}

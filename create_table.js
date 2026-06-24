const { Client } = require('pg');

const client = new Client({ connectionString: 'postgresql://postgres:Arjuna@90143@localhost:5432/mms' });

client.connect().then(async () => {
  try {
    await client.query(`DROP TABLE IF EXISTS "downtime_record" CASCADE;`);
    await client.query(`
      CREATE TABLE "downtime_record" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "created_by" uuid,
        "updated_by" uuid,
        "asset_id" uuid NOT NULL,
        "work_order_id" uuid,
        "started_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "ended_at" TIMESTAMP WITH TIME ZONE,
        "duration_minutes" integer,
        "cause_category" character varying NOT NULL,
        "reported_by" uuid NOT NULL,
        "reported_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "impact_description" text,
        "is_planned" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_downtime_record_id" PRIMARY KEY ("id")
      );
    `);
    console.log('Table downtime_record recreated successfully with correct schema!');
  } catch (err) {
    console.error('Error recreating table:', err);
  } finally {
    client.end();
  }
}).catch(console.error);

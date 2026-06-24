const { Client } = require('pg');

const client = new Client({ connectionString: 'postgresql://postgres:Arjuna@90143@localhost:5432/mms' });

client.connect().then(async () => {
  try {
    const tenantId = 'dev-tenant';
    const res = await client.query(`
      INSERT INTO tenant_config (
        id,
        tenant_id,
        "industryType",
        country,
        default_timezone,
        default_locale,
        default_currency,
        pm_number_format,
        wo_number_format,
        fiscal_year_start_month,
        capabilities,
        created_at,
        updated_at,
        version
      ) VALUES (
        gen_random_uuid(),
        $1,
        'general',
        'US',
        'UTC',
        'en-US',
        'USD',
        'PM-{YY}-{MM}-{0000}',
        'WO-{YY}-{MM}-{0000}',
        1,
        '["oee", "dashboard", "work-orders", "assets", "inventory", "reports"]'::jsonb,
        NOW(),
        NOW(),
        1
      )
      RETURNING *;
    `, [tenantId]);
    console.log('Inserted dev-tenant config:', res.rows[0]);
  } catch (err) {
    console.error('Error inserting:', err);
  } finally {
    client.end();
  }
}).catch(console.error);

const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:Arjuna@90143@localhost:5432/mms' });
client.connect().then(async () => {
  const res = await client.query('SELECT * FROM tenant_configs');
  console.log(JSON.stringify(res.rows, null, 2));
  client.end();
}).catch(console.error);

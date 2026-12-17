import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {migrateSchema} from '../src/partner-reporting/schema-migrations.js';

test('vita_returns has no jurisdiction default after migrations, and existing rows are unchanged', async () => {
  const pg = new PGlite();
  const q = async (text, params = []) => (await pg.query(text, params)).rows;
  q.tx = statements =>
    pg.transaction(async tx => {
      const results = [];
      for (const [text, params] of statements) {
        results.push(await tx.query(text, params ?? []));
      }
      return results.map(result => result.rows);
    });
  try {
    // An install from before migration 0014: the old default is in place and a row relies on it.
    await migrateSchema(q);
    await q(
      "alter table vita_returns alter column jurisdiction_code set default 'US-MD'",
    );
    await q(
      `insert into vita_returns (case_id, tax_year, filing_status, prepared_by)
       values ('CASE-OLD', 2026, 'single', 'director')`,
    );
    await q(
      `delete from schema_migrations
       where migration_id = '0014_vita_returns_no_default_jurisdiction'`,
    );

    const out = await migrateSchema(q);
    assert.deepEqual(out.applied, [
      '0014_vita_returns_no_default_jurisdiction',
    ]);

    const [column] = await q(
      `select column_default, is_nullable from information_schema.columns
       where table_name = 'vita_returns' and column_name = 'jurisdiction_code'`,
    );
    assert.equal(column.column_default, null);
    assert.equal(column.is_nullable, 'NO');

    const [old] = await q(
      "select jurisdiction_code from vita_returns where case_id = 'CASE-OLD'",
    );
    assert.equal(old.jurisdiction_code, 'US-MD');

    await assert.rejects(
      pg.query(
        `insert into vita_returns (case_id, tax_year, filing_status, prepared_by)
         values ('CASE-NEW', 2026, 'single', 'director')`,
      ),
      /jurisdiction_code/,
    );
  } finally {
    await pg.close();
  }
});

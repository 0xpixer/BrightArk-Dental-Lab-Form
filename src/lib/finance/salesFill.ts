import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { syncImportedIDesignCases } from '@/lib/idesign/importedCases'

/**
 * Records without a sales account (e.g. imported for a doctor who has no account yet) take the sales account
 * of the same doctor's other records, when all of those agree on one. The imported Sales name isn't used:
 * it doesn't map to one account reliably. Returns the ids it filled.
 */
export async function fillMissingSalesFromDoctor() {
  const result = await getDb().execute<{ id: number }>(sql`
    update idesign_orders o
    set sales_account_id = m.sales_account_id, assignment_updated_at = now()
    from (
      select doctor_name, min(sales_account_id) as sales_account_id
      from idesign_orders
      where sales_account_id is not null and trim(doctor_name) not in ('', '-')
      group by doctor_name
      having count(distinct sales_account_id) = 1
    ) m
    where o.sales_account_id is null and o.doctor_name = m.doctor_name
    returning o.id`)
  const ids = (result.rows ?? []).map((row) => Number(row.id))
  await syncImportedIDesignCases(ids)
  return ids
}

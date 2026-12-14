-- Apply after nexmeda-enhancement-migration.sql,
-- nexmeda-medicine-catalog-migration.sql, and nexmeda-workflow-migration.sql.
-- Adds the supplied opening balances without overwriting existing medicine stock.
begin;

with new_medicines as (
  insert into public.medicines (
    kode_obat,
    nama_obat,
    satuan,
    stok,
    stok_minimum,
    bentuk_sediaan,
    kekuatan
  ) values
    ('OB001', 'Parasetamol', 'tablet', 500, 10, 'Tablet', '500 mg'),
    ('OB002', 'Amoksisilin', 'kapsul', 300, 10, 'Kapsul', '500 mg'),
    ('OB003', 'Amlodipin', 'tablet', 200, 10, 'Tablet', '5 mg'),
    ('OB004', 'Metformin', 'tablet', 250, 10, 'Tablet', '500 mg'),
    ('OB005', 'Oralit', 'sachet', 100, 10, 'Sachet', null),
    ('OB006', 'Antasida', 'tablet', 150, 10, 'Tablet', null),
    ('OB007', 'Vitamin B kompleks', 'tablet', 200, 10, 'Tablet', null),
    ('OB008', 'Tablet tambah darah', 'tablet', 300, 10, 'Tablet', null)
  on conflict (kode_obat) do nothing
  returning id, stok
)
insert into public.medicine_stock_movements (
  medicine_id,
  jenis,
  jumlah,
  catatan
)
select
  id,
  'Masuk',
  stok,
  'Stok awal dari data master obat'
from new_medicines
where stok > 0;

commit;

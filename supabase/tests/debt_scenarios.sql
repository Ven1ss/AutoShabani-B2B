-- Financial and authorization scenarios for the customer debt ledger.
-- Expects the harness, the migration, and an admin session to already be in place.

DO $$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  customer_id uuid := '22222222-2222-2222-2222-222222222222';
  saved jsonb;
  detail jsonb;
  invoice jsonb;
  invoice_a jsonb;
  invoice_b jsonb;
  payment jsonb;
  aging jsonb;
  listed jsonb;
  cid uuid;
  inv uuid;
  today date;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', admin_id::text, false);
  INSERT INTO public.user_roles (user_id, role)
  VALUES (admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (customer_id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  today := public.debt_business_today();

  saved := public.debt_save_customer(NULL, 'Ana Shabani', 'Shabani Parts', '+355691112233', 'Tirana', 'ana', 'ana@example.com', 'Counter customer', false);
  cid := (saved->>'id')::uuid;
  IF saved->>'full_name' <> 'Ana Shabani' OR saved->>'customer_code' IS NULL THEN
    RAISE EXCEPTION 'Scenario 1 failed: customer was not saved';
  END IF;

  listed := public.debt_search_customers('Ana', 'active', 'name', 25, 0);
  IF (listed->>'total')::int <> 1 THEN
    RAISE EXCEPTION 'Scenario 1 failed: customer missing from search';
  END IF;

  detail := public.debt_customer_detail(cid);
  IF detail->'customer'->>'full_name' <> 'Ana Shabani' THEN
    RAISE EXCEPTION 'Scenario 1 failed: profile missing';
  END IF;

  invoice := public.debt_create_invoice(
    cid, NULL, today, today + 30, 'Brake parts', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Brake pads', 'sku', 'BP-1', 'quantity', 2, 'unit_price', 250))
  );
  inv := (invoice->>'id')::uuid;
  detail := public.debt_customer_detail(cid);
  IF (detail->'summary'->>'outstanding')::numeric <> 500 THEN
    RAISE EXCEPTION 'Scenario 2 failed: expected 500 got %', detail->'summary'->>'outstanding';
  END IF;
  IF invoice->>'status' <> 'unpaid' THEN
    RAISE EXCEPTION 'Scenario 2 failed: status %', invoice->>'status';
  END IF;

  PERFORM public.debt_record_payment(
    cid, today, 200, 'cash', NULL, NULL,
    jsonb_build_array(jsonb_build_object('invoice_id', inv, 'amount', 200))
  );
  detail := public.debt_customer_detail(cid);
  IF (detail->'summary'->>'outstanding')::numeric <> 300 THEN
    RAISE EXCEPTION 'Scenario 3 failed: expected 300 got %', detail->'summary'->>'outstanding';
  END IF;
  IF detail->'invoices'->0->>'status' <> 'partial' THEN
    RAISE EXCEPTION 'Scenario 3 failed: status %', detail->'invoices'->0->>'status';
  END IF;

  PERFORM public.debt_record_payment(
    cid, today, 100, 'bank_transfer', 'BANK-1', NULL,
    jsonb_build_array(jsonb_build_object('invoice_id', inv, 'amount', 100))
  );
  detail := public.debt_customer_detail(cid);
  IF (detail->'summary'->>'outstanding')::numeric <> 200 THEN
    RAISE EXCEPTION 'Scenario 4 failed: expected 200 got %', detail->'summary'->>'outstanding';
  END IF;

  PERFORM public.debt_record_payment(
    cid, today, 200, 'cash', NULL, 'final',
    jsonb_build_array(jsonb_build_object('invoice_id', inv, 'amount', 200))
  );
  detail := public.debt_customer_detail(cid);
  IF (detail->'summary'->>'outstanding')::numeric <> 0 THEN
    RAISE EXCEPTION 'Scenario 5 failed: expected 0 got %', detail->'summary'->>'outstanding';
  END IF;
  IF detail->'invoices'->0->>'status' <> 'paid' THEN
    RAISE EXCEPTION 'Scenario 5 failed: status %', detail->'invoices'->0->>'status';
  END IF;

  invoice_a := public.debt_create_invoice(
    cid, NULL, today, today + 10, 'Filters', NULL,
    jsonb_build_array(
      jsonb_build_object('description', 'Oil filter', 'sku', 'OF-1', 'quantity', 1, 'unit_price', 40),
      jsonb_build_object('description', 'Air filter', 'sku', 'AF-1', 'quantity', 1, 'unit_price', 60)
    )
  );
  invoice_b := public.debt_create_invoice(
    cid, NULL, today, today + 10, 'Belts', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Timing belt', 'sku', 'TB-1', 'quantity', 1, 'unit_price', 150))
  );
  PERFORM public.debt_record_payment(
    cid, today, 180, 'other', NULL, 'split',
    jsonb_build_array(
      jsonb_build_object('invoice_id', invoice_a->>'id', 'amount', 100),
      jsonb_build_object('invoice_id', invoice_b->>'id', 'amount', 80)
    )
  );
  detail := public.debt_customer_detail(cid);
  IF (
    SELECT (item->>'remaining')::numeric
    FROM jsonb_array_elements(detail->'invoices') item
    WHERE item->>'id' = invoice_a->>'id'
  ) <> 0 THEN
    RAISE EXCEPTION 'Scenario 6 failed: first invoice remaining is not 0';
  END IF;
  IF (
    SELECT (item->>'remaining')::numeric
    FROM jsonb_array_elements(detail->'invoices') item
    WHERE item->>'id' = invoice_b->>'id'
  ) <> 70 THEN
    RAISE EXCEPTION 'Scenario 6 failed: second invoice remaining is not 70';
  END IF;

  PERFORM public.debt_create_invoice(
    cid, NULL, today - 10, today - 1, 'Recent overdue', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Wipers', 'quantity', 1, 'unit_price', 15))
  );
  PERFORM public.debt_create_invoice(
    cid, NULL, today - 50, today - 45, 'Mid overdue', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Battery', 'quantity', 1, 'unit_price', 90))
  );
  PERFORM public.debt_create_invoice(
    cid, NULL, today - 120, today - 100, 'Old overdue', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Radiator', 'quantity', 1, 'unit_price', 220))
  );
  PERFORM public.debt_create_invoice(
    cid, NULL, today, today + 20, 'Not due', NULL,
    jsonb_build_array(jsonb_build_object('description', 'Spark plugs', 'quantity', 4, 'unit_price', 5))
  );
  aging := public.debt_aging(NULL);
  IF (
    SELECT (bucket->>'amount')::numeric
    FROM jsonb_array_elements(aging->'buckets') bucket
    WHERE bucket->>'key' = 'd1_30'
  ) <> 15 THEN
    RAISE EXCEPTION 'Scenario 7 failed: 1-30 bucket %', aging->'buckets';
  END IF;
  IF (
    SELECT (bucket->>'amount')::numeric
    FROM jsonb_array_elements(aging->'buckets') bucket
    WHERE bucket->>'key' = 'd31_60'
  ) <> 90 THEN
    RAISE EXCEPTION 'Scenario 7 failed: 31-60 bucket';
  END IF;
  IF (
    SELECT (bucket->>'amount')::numeric
    FROM jsonb_array_elements(aging->'buckets') bucket
    WHERE bucket->>'key' = 'd90_plus'
  ) <> 220 THEN
    RAISE EXCEPTION 'Scenario 7 failed: 90+ bucket';
  END IF;
  IF (
    SELECT (bucket->>'amount')::numeric
    FROM jsonb_array_elements(aging->'buckets') bucket
    WHERE bucket->>'key' = 'current'
  ) <> 90 THEN
    RAISE EXCEPTION 'Scenario 7 failed: current bucket expected 90 (70 remaining + 20 not due) got %', aging->'buckets';
  END IF;

  payment := (
    SELECT item
    FROM jsonb_array_elements(public.debt_customer_detail(cid)->'payments') item
    WHERE (item->>'amount')::numeric = 200
      AND item->>'reversed_at' IS NULL
    LIMIT 1
  );
  PERFORM public.debt_reverse_payment((payment->>'id')::uuid, 'Recorded on the wrong invoice');
  detail := public.debt_customer_detail(cid);
  IF (
    SELECT (item->>'remaining')::numeric
    FROM jsonb_array_elements(detail->'invoices') item
    WHERE item->>'id' = inv::text
  ) <> 200 THEN
    RAISE EXCEPTION 'Scenario 8 failed: reversal did not restore 200, detail %', detail->'summary';
  END IF;

  BEGIN
    PERFORM public.debt_record_payment(
      cid, today, 9999, 'cash', NULL, NULL,
      jsonb_build_array(jsonb_build_object('invoice_id', inv, 'amount', 9999))
    );
    RAISE EXCEPTION 'Over-allocation was accepted';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE 'VALIDATION:%' THEN
        RAISE;
      END IF;
  END;

  BEGIN
    PERFORM public.debt_save_customer(NULL, 'Ana Shabani', NULL, '+355699999999', NULL, NULL, NULL, NULL, false);
    RAISE EXCEPTION 'Duplicate customer was accepted';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM <> 'DUPLICATE_CUSTOMER' THEN
        RAISE;
      END IF;
  END;

  PERFORM public.debt_archive_customer(cid, true);
  IF (public.debt_customer_detail(cid)->'customer'->>'archived_at') IS NULL THEN
    RAISE EXCEPTION 'Archive did not keep the customer';
  END IF;
  IF (public.debt_customer_detail(cid)->'summary'->>'outstanding')::numeric <= 0 THEN
    RAISE EXCEPTION 'Archived customer lost financial history';
  END IF;

  IF (SELECT count(*) FROM public.debt_audit_logs) < 5 THEN
    RAISE EXCEPTION 'Audit log is missing entries';
  END IF;

  BEGIN
    UPDATE public.debt_audit_logs SET action = 'tampered' WHERE true;
    RAISE EXCEPTION 'Audit update was allowed';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM <> 'Audit records cannot be changed' THEN
        RAISE;
      END IF;
  END;
END $$;

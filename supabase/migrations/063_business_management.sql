-- ============================================================
-- 063_business_management.sql — Business management module
--
-- Adds the operational tables a small business needs on top of
-- the CRM: products (catalog), orders (+ items), invoices and
-- quotations (+ items), follow-up tasks, appointments, and an
-- activity log that records who changed what.
--
-- Tenancy follows the account-sharing model from 017: every
-- table carries account_id (NOT NULL) and user_id (creator),
-- and RLS is driven by is_account_member(account_id, min_role).
--   - viewer     : SELECT only
--   - agent+     : operand writes (orders, invoices, tasks,
--                  appointments, products)
--   - activity   : insert happens only inside a SECURITY DEFINER
--                  trigger; clients can read, never write.
--
-- Idempotent — safe to run more than once.
-- ============================================================

-- ============================================================
-- DOCUMENT NUMBER SEQUENCES
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS order_number_seq;
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq;

GRANT USAGE, SELECT ON SEQUENCE order_number_seq TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE invoice_number_seq TO authenticated, service_role;

-- ============================================================
-- PRODUCTS (catalog)
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sku TEXT,
  description TEXT,
  price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_account ON products(account_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_account_sku
  ON products(account_id, lower(sku))
  WHERE sku IS NOT NULL AND btrim(sku) <> '';

-- ============================================================
-- ORDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL DEFAULT (
    'ORD-' || lpad(nextval('order_number_seq')::text, 6, '0')
  ),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'confirmed', 'processing', 'delivered', 'cancelled')),
  currency TEXT NOT NULL DEFAULT 'USD',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  expected_delivery DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_account ON orders(account_id);
CREATE INDEX IF NOT EXISTS idx_orders_account_created ON orders(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_contact ON orders(contact_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_account_number
  ON orders(account_id, order_number);

-- ============================================================
-- ORDER_ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ============================================================
-- INVOICES (and quotations)
-- ============================================================
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'invoice'
    CHECK (kind IN ('invoice', 'quotation')),
  invoice_number TEXT NOT NULL DEFAULT (
    'INV-' || lpad(nextval('invoice_number_seq')::text, 6, '0')
  ),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'partial', 'paid', 'cancelled')),
  currency TEXT NOT NULL DEFAULT 'USD',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_date DATE,
  issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_account ON invoices(account_id);
CREATE INDEX IF NOT EXISTS idx_invoices_account_created ON invoices(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_contact ON invoices(contact_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_account_number
  ON invoices(account_id, invoice_number);

-- ============================================================
-- INVOICE_ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);

-- ============================================================
-- TASKS (follow-ups / reminders)
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'done', 'cancelled')),
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_account ON tasks(account_id);
CREATE INDEX IF NOT EXISTS idx_tasks_account_status_due
  ON tasks(account_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON tasks(assigned_to);

-- ============================================================
-- APPOINTMENTS (bookings)
-- ============================================================
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  notes TEXT,
  location TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_appointments_account ON appointments(account_id);
CREATE INDEX IF NOT EXISTS idx_appointments_account_start
  ON appointments(account_id, starts_at);

-- ============================================================
-- ACTIVITY_LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  summary TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_log_account_created
  ON activity_log(account_id, created_at DESC);

-- ============================================================
-- UPDATED_AT + COMPLETED_AT + NUMBER TRIGGERS
-- ============================================================
DROP TRIGGER IF EXISTS set_updated_at ON products;
DROP TRIGGER IF EXISTS set_updated_at ON orders;
DROP TRIGGER IF EXISTS set_updated_at ON invoices;
DROP TRIGGER IF EXISTS set_updated_at ON tasks;
DROP TRIGGER IF EXISTS set_updated_at ON appointments;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION public.stamp_task_completed_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'done' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.completed_at := COALESCE(NEW.completed_at, NOW());
    ELSIF OLD.status IS DISTINCT FROM 'done' THEN
      NEW.completed_at := NOW();
    ELSE
      NEW.completed_at := COALESCE(OLD.completed_at, NOW());
    END IF;
  ELSE
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tasks_stamp_completed_at ON tasks;
CREATE TRIGGER tasks_stamp_completed_at
  BEFORE INSERT OR UPDATE OF status ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.stamp_task_completed_at();

CREATE OR REPLACE FUNCTION public.stamp_invoice_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.invoice_number IS NULL OR btrim(NEW.invoice_number) = '' THEN
    NEW.invoice_number :=
      CASE WHEN NEW.kind = 'quotation' THEN 'QUO-' ELSE 'INV-' END
      || lpad(nextval('invoice_number_seq')::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS invoices_stamp_number ON invoices;
CREATE TRIGGER invoices_stamp_number
  BEFORE INSERT ON invoices
  FOR EACH ROW EXECUTE FUNCTION public.stamp_invoice_number();

-- ============================================================
-- ACTIVITY LOG TRIGGER
--
-- Generic after-change logger attached to the business tables.
-- SECURITY DEFINER so the insert succeeds even though clients
-- have no INSERT policy on activity_log.
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_business_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account UUID;
  v_entity UUID;
  v_summary TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_account := OLD.account_id;
    v_entity := OLD.id;
  ELSE
    v_account := NEW.account_id;
    v_entity := NEW.id;
  END IF;

  IF v_account IS NULL THEN
    RETURN NULL;
  END IF;

  v_summary := initcap(replace(TG_TABLE_NAME, '_', ' ')) || ' ' || lower(TG_OP);

  INSERT INTO public.activity_log (account_id, user_id, action, entity_type, entity_id, summary)
  VALUES (v_account, auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_entity, v_summary);

  RETURN NULL;
END;
$$;

ALTER FUNCTION public.log_business_activity() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.log_business_activity() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.stamp_task_completed_at() OWNER TO postgres;
ALTER FUNCTION public.stamp_invoice_number() OWNER TO postgres;

DROP TRIGGER IF EXISTS products_log_activity ON products;
DROP TRIGGER IF EXISTS orders_log_activity ON orders;
DROP TRIGGER IF EXISTS invoices_log_activity ON invoices;
DROP TRIGGER IF EXISTS tasks_log_activity ON tasks;
DROP TRIGGER IF EXISTS appointments_log_activity ON appointments;

CREATE TRIGGER products_log_activity
  AFTER INSERT OR UPDATE OR DELETE ON products
  FOR EACH ROW EXECUTE FUNCTION public.log_business_activity();
CREATE TRIGGER orders_log_activity
  AFTER INSERT OR UPDATE OR DELETE ON orders
  FOR EACH ROW EXECUTE FUNCTION public.log_business_activity();
CREATE TRIGGER invoices_log_activity
  AFTER INSERT OR UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION public.log_business_activity();
CREATE TRIGGER tasks_log_activity
  AFTER INSERT OR UPDATE OR DELETE ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.log_business_activity();
CREATE TRIGGER appointments_log_activity
  AFTER INSERT OR UPDATE OR DELETE ON appointments
  FOR EACH ROW EXECUTE FUNCTION public.log_business_activity();

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- ---- products ---------------------------------------------------
DROP POLICY IF EXISTS products_select ON products;
DROP POLICY IF EXISTS products_insert ON products;
DROP POLICY IF EXISTS products_update ON products;
DROP POLICY IF EXISTS products_delete ON products;
CREATE POLICY products_select ON products FOR SELECT USING (is_account_member(account_id));
CREATE POLICY products_insert ON products FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY products_update ON products FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY products_delete ON products FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- orders -----------------------------------------------------
DROP POLICY IF EXISTS orders_select ON orders;
DROP POLICY IF EXISTS orders_insert ON orders;
DROP POLICY IF EXISTS orders_update ON orders;
DROP POLICY IF EXISTS orders_delete ON orders;
CREATE POLICY orders_select ON orders FOR SELECT USING (is_account_member(account_id));
CREATE POLICY orders_insert ON orders FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY orders_update ON orders FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY orders_delete ON orders FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- order_items (parent join) ---------------------------------
DROP POLICY IF EXISTS order_items_select ON order_items;
DROP POLICY IF EXISTS order_items_modify ON order_items;
CREATE POLICY order_items_select ON order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders o WHERE o.id = order_items.order_id AND is_account_member(o.account_id))
);
CREATE POLICY order_items_modify ON order_items FOR ALL USING (
  EXISTS (SELECT 1 FROM orders o WHERE o.id = order_items.order_id AND is_account_member(o.account_id, 'agent'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM orders o WHERE o.id = order_items.order_id AND is_account_member(o.account_id, 'agent'))
);

-- ---- invoices ---------------------------------------------------
DROP POLICY IF EXISTS invoices_select ON invoices;
DROP POLICY IF EXISTS invoices_insert ON invoices;
DROP POLICY IF EXISTS invoices_update ON invoices;
DROP POLICY IF EXISTS invoices_delete ON invoices;
CREATE POLICY invoices_select ON invoices FOR SELECT USING (is_account_member(account_id));
CREATE POLICY invoices_insert ON invoices FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY invoices_update ON invoices FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY invoices_delete ON invoices FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- invoice_items (parent join) -------------------------------
DROP POLICY IF EXISTS invoice_items_select ON invoice_items;
DROP POLICY IF EXISTS invoice_items_modify ON invoice_items;
CREATE POLICY invoice_items_select ON invoice_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_items.invoice_id AND is_account_member(i.account_id))
);
CREATE POLICY invoice_items_modify ON invoice_items FOR ALL USING (
  EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_items.invoice_id AND is_account_member(i.account_id, 'agent'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_items.invoice_id AND is_account_member(i.account_id, 'agent'))
);

-- ---- tasks ------------------------------------------------------
DROP POLICY IF EXISTS tasks_select ON tasks;
DROP POLICY IF EXISTS tasks_insert ON tasks;
DROP POLICY IF EXISTS tasks_update ON tasks;
DROP POLICY IF EXISTS tasks_delete ON tasks;
CREATE POLICY tasks_select ON tasks FOR SELECT USING (is_account_member(account_id));
CREATE POLICY tasks_insert ON tasks FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY tasks_update ON tasks FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY tasks_delete ON tasks FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- appointments -----------------------------------------------
DROP POLICY IF EXISTS appointments_select ON appointments;
DROP POLICY IF EXISTS appointments_insert ON appointments;
DROP POLICY IF EXISTS appointments_update ON appointments;
DROP POLICY IF EXISTS appointments_delete ON appointments;
CREATE POLICY appointments_select ON appointments FOR SELECT USING (is_account_member(account_id));
CREATE POLICY appointments_insert ON appointments FOR INSERT WITH CHECK (is_account_member(account_id, 'agent'));
CREATE POLICY appointments_update ON appointments FOR UPDATE USING (is_account_member(account_id, 'agent'));
CREATE POLICY appointments_delete ON appointments FOR DELETE USING (is_account_member(account_id, 'agent'));

-- ---- activity_log -----------------------------------------------
DROP POLICY IF EXISTS activity_log_select ON activity_log;
CREATE POLICY activity_log_select ON activity_log FOR SELECT USING (is_account_member(account_id));
-- Inserts happen only through the SECURITY DEFINER trigger above.
-- No client INSERT / UPDATE / DELETE policies.

-- ============================================================
-- GRANTS (explicit, so a db push on a fresh schema works even
-- if 061's ALTER DEFAULT PRIVILEGES has not run for this role)
-- ============================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON
  products, orders, order_items, invoices, invoice_items,
  tasks, appointments, activity_log
  TO authenticated, service_role;

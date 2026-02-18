-- ======================================
-- SME Order — Multi-Shop Database Setup
-- รัน SQL นี้ใน Supabase SQL Editor
-- ใช้ IF NOT EXISTS เพื่อไม่ซ้ำ
-- ======================================

-- ตาราง shops (ร้านค้า)
CREATE TABLE IF NOT EXISTS shops (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  is_open BOOLEAN DEFAULT true,
  avg_prep_time INT DEFAULT 15,
  phone TEXT,
  line_id TEXT,
  facebook TEXT,
  business_hours JSONB DEFAULT '{}',
  promptpay_id TEXT,
  bank_name TEXT,
  bank_account TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- เพิ่มคอลัมน์ใหม่ (สำหรับ migration)
ALTER TABLE shops ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS line_id TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS facebook TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS business_hours JSONB DEFAULT '{}';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS promptpay_id TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS bank_account TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

-- ตาราง categories (หมวดหมู่)
CREATE TABLE IF NOT EXISTS categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  sort_order INT DEFAULT 0
);

-- ตาราง menu_items (เมนูอาหาร)
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL,
  image_url TEXT,
  is_available BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0
);

-- ตาราง orders (ออเดอร์)
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  queue_number INT NOT NULL,
  table_number TEXT,
  customer_name TEXT,
  customer_note TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','preparing','ready','completed','cancelled')),
  total NUMERIC NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- เพิ่ม table_number ถ้ายังไม่มี (สำหรับ migration)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS table_number TEXT;

-- ตาราง order_items (รายการในออเดอร์)
CREATE TABLE IF NOT EXISTS order_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  quantity INT NOT NULL,
  price NUMERIC NOT NULL,
  note TEXT
);

-- ตาราง addon_groups (กลุ่มตัวเลือก เช่น ระดับเผ็ด)
CREATE TABLE IF NOT EXISTS addon_groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  is_required BOOLEAN DEFAULT false,
  max_select INT DEFAULT 1
);

-- ตาราง addon_items (ตัวเลือกย่อย เช่น ไม่เผ็ด / เผ็ดน้อย)
CREATE TABLE IF NOT EXISTS addon_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES addon_groups(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  extra_price NUMERIC DEFAULT 0
);

-- ตาราง menu_item_addon_groups (เชื่อมเมนูกับกลุ่มตัวเลือก)
CREATE TABLE IF NOT EXISTS menu_item_addon_groups (
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE CASCADE NOT NULL,
  addon_group_id UUID REFERENCES addon_groups(id) ON DELETE CASCADE NOT NULL,
  PRIMARY KEY (menu_item_id, addon_group_id)
);

-- ตาราง landing_content (เนื้อหาหน้าแรก)
CREATE TABLE IF NOT EXISTS landing_content (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ตาราง reviews (รีวิวจากลูกค้า)
CREATE TABLE IF NOT EXISTS reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  content TEXT NOT NULL,
  rating INT DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  avatar_url TEXT,
  is_visible BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ======================================
-- Row Level Security (RLS)
-- ======================================

ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE addon_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_addon_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE landing_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- ลบ policy เก่า (ถ้ามี) แล้วสร้างใหม่
DROP POLICY IF EXISTS "owner_manage_shop" ON shops;
DROP POLICY IF EXISTS "public_read_shops" ON shops;
DROP POLICY IF EXISTS "owner_manage_categories" ON categories;
DROP POLICY IF EXISTS "public_read_categories" ON categories;
DROP POLICY IF EXISTS "owner_manage_menu" ON menu_items;
DROP POLICY IF EXISTS "public_read_menu" ON menu_items;
DROP POLICY IF EXISTS "owner_manage_orders" ON orders;
DROP POLICY IF EXISTS "public_insert_orders" ON orders;
DROP POLICY IF EXISTS "public_read_orders" ON orders;
DROP POLICY IF EXISTS "owner_manage_order_items" ON order_items;
DROP POLICY IF EXISTS "public_insert_order_items" ON order_items;
DROP POLICY IF EXISTS "public_read_order_items" ON order_items;
DROP POLICY IF EXISTS "owner_manage_addon_groups" ON addon_groups;
DROP POLICY IF EXISTS "public_read_addon_groups" ON addon_groups;
DROP POLICY IF EXISTS "owner_manage_addon_items" ON addon_items;
DROP POLICY IF EXISTS "public_read_addon_items" ON addon_items;
DROP POLICY IF EXISTS "owner_manage_menu_addon_groups" ON menu_item_addon_groups;
DROP POLICY IF EXISTS "public_read_menu_addon_groups" ON menu_item_addon_groups;

-- Shops: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_shop" ON shops FOR ALL USING (auth.uid() = owner_id);
CREATE POLICY "public_read_shops" ON shops FOR SELECT USING (true);

-- Categories: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_categories" ON categories FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_categories" ON categories FOR SELECT USING (true);

-- Menu items: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_menu" ON menu_items FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_menu" ON menu_items FOR SELECT USING (true);

-- Orders: เจ้าของจัดการได้, ทุกคนสร้าง+ดูได้
CREATE POLICY "owner_manage_orders" ON orders FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_insert_orders" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "public_read_orders" ON orders FOR SELECT USING (true);

-- Order items: เจ้าของจัดการได้, ทุกคนสร้าง+ดูได้
CREATE POLICY "owner_manage_order_items" ON order_items FOR ALL
  USING (order_id IN (SELECT id FROM orders WHERE shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid())));
CREATE POLICY "public_insert_order_items" ON order_items FOR INSERT WITH CHECK (true);
CREATE POLICY "public_read_order_items" ON order_items FOR SELECT USING (true);

-- Addon groups: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_addon_groups" ON addon_groups FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_addon_groups" ON addon_groups FOR SELECT USING (true);

-- Addon items: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_addon_items" ON addon_items FOR ALL
  USING (group_id IN (SELECT id FROM addon_groups WHERE shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid())));
CREATE POLICY "public_read_addon_items" ON addon_items FOR SELECT USING (true);

-- Menu-addon link: เจ้าของจัดการได้, ทุกคนดูได้
CREATE POLICY "owner_manage_menu_addon_groups" ON menu_item_addon_groups FOR ALL
  USING (menu_item_id IN (SELECT id FROM menu_items WHERE shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid())));
CREATE POLICY "public_read_menu_addon_groups" ON menu_item_addon_groups FOR SELECT USING (true);

-- Landing content: authenticated จัดการได้, ทุกคนดูได้
DROP POLICY IF EXISTS "auth_manage_landing_content" ON landing_content;
DROP POLICY IF EXISTS "public_read_landing_content" ON landing_content;
CREATE POLICY "auth_manage_landing_content" ON landing_content FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "public_read_landing_content" ON landing_content FOR SELECT USING (true);

-- Reviews: authenticated จัดการได้, ทุกคนดูได้
DROP POLICY IF EXISTS "auth_manage_reviews" ON reviews;
DROP POLICY IF EXISTS "public_read_reviews" ON reviews;
CREATE POLICY "auth_manage_reviews" ON reviews FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "public_read_reviews" ON reviews FOR SELECT USING (true);

-- ======================================
-- Subscription & Payment System
-- ======================================

-- ตาราง subscriptions (แพ็กเกจที่ร้านใช้)
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','enterprise')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pending','expired','cancelled')),
  started_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  billing_cycle TEXT DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly','yearly')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ตาราง payment_proofs (หลักฐานการจ่ายเงิน)
CREATE TABLE IF NOT EXISTS payment_proofs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  subscription_id UUID REFERENCES subscriptions(id),
  plan TEXT NOT NULL,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  amount NUMERIC NOT NULL,
  proof_url TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_proofs ENABLE ROW LEVEL SECURITY;

-- Subscriptions: เจ้าของจัดการได้, admin ดูทั้งหมด
DROP POLICY IF EXISTS "owner_manage_subscriptions" ON subscriptions;
DROP POLICY IF EXISTS "public_read_subscriptions" ON subscriptions;
CREATE POLICY "owner_manage_subscriptions" ON subscriptions FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_subscriptions" ON subscriptions FOR SELECT USING (true);

-- Payment proofs: เจ้าของจัดการได้, admin ดูทั้งหมด
DROP POLICY IF EXISTS "owner_manage_payment_proofs" ON payment_proofs;
DROP POLICY IF EXISTS "public_read_payment_proofs" ON payment_proofs;
CREATE POLICY "owner_manage_payment_proofs" ON payment_proofs FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_payment_proofs" ON payment_proofs FOR SELECT USING (true);

-- Storage bucket for payment proofs
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "auth_upload_payment_proofs" ON storage.objects;
DROP POLICY IF EXISTS "public_read_payment_proofs_storage" ON storage.objects;
CREATE POLICY "auth_upload_payment_proofs" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payment-proofs' AND auth.uid() IS NOT NULL);
CREATE POLICY "public_read_payment_proofs_storage" ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-proofs');

-- ======================================
-- Promotions (โปรโมชั่น / ส่วนลด)
-- ======================================

CREATE TABLE IF NOT EXISTS promotions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  shop_id UUID REFERENCES shops(id) ON DELETE CASCADE NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'percent' CHECK (type IN ('percent','fixed')),
  value NUMERIC NOT NULL,
  min_order NUMERIC DEFAULT 0,
  max_discount NUMERIC,
  usage_limit INT,
  used_count INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_manage_promotions" ON promotions;
DROP POLICY IF EXISTS "public_read_promotions" ON promotions;
CREATE POLICY "owner_manage_promotions" ON promotions FOR ALL
  USING (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()))
  WITH CHECK (shop_id IN (SELECT id FROM shops WHERE owner_id = auth.uid()));
CREATE POLICY "public_read_promotions" ON promotions FOR SELECT USING (true);

-- เพิ่ม discount_amount ใน orders (เก็บส่วนลดที่ใช้)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS promo_code TEXT;

-- RPC function สำหรับ increment promo usage count
CREATE OR REPLACE FUNCTION increment_promo_usage(promo_code TEXT, promo_shop_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE promotions SET used_count = used_count + 1
  WHERE code = promo_code AND shop_id = promo_shop_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ให้ anon เรียก function ได้ (ลูกค้าสั่งอาหารโดยไม่ต้อง login)
GRANT EXECUTE ON FUNCTION increment_promo_usage TO anon;
GRANT EXECUTE ON FUNCTION increment_promo_usage TO authenticated;

-- Function: เพิ่มจำนวนการใช้โปรโมชั่น
CREATE OR REPLACE FUNCTION increment_promo_usage(promo_code TEXT, promo_shop_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE promotions SET used_count = used_count + 1
  WHERE code = promo_code AND shop_id = promo_shop_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ======================================
-- Supabase Realtime (จำเป็นสำหรับ WebSocket)
-- ======================================
-- เปิด Realtime สำหรับตาราง orders (ถ้ายังไม่ได้เพิ่ม)
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE order_items;

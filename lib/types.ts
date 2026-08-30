export interface Shop {
    id: string
    owner_id: string
    name: string
    description?: string
    image_url?: string
    cover_image_url?: string
    is_open: boolean
    is_suspended?: boolean
    avg_prep_time: number
    phone?: string
    line_id?: string
    facebook?: string
    business_hours?: Record<string, { open: string; close: string; closed?: boolean }>
    promptpay_id?: string
    bank_name?: string
    bank_account?: string
    created_at: string
}

export interface Category {
    id: string
    shop_id: string
    name: string
    sort_order: number
}

export interface MenuItem {
    id: string
    shop_id: string
    category_id: string
    name: string
    description?: string
    price: number
    image_url?: string
    is_available: boolean
    sort_order: number
    addon_groups?: AddonGroup[]
}

export interface AddonGroup {
    id: string
    shop_id: string
    name: string
    is_required: boolean
    max_select: number
    items?: AddonItem[]
}

export interface AddonItem {
    id: string
    group_id: string
    name: string
    extra_price: number
}

export interface SelectedAddon {
    group_name: string
    item_name: string
    extra_price: number
}

export interface Order {
    id: string
    shop_id: string
    queue_number: number
    table_number?: string
    customer_name?: string
    customer_note?: string
    status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled'
    total: number
    created_at: string
    updated_at: string
    items?: OrderItem[]
}

export interface OrderItem {
    id: string
    order_id: string
    menu_item_id: string
    menu_item?: MenuItem
    quantity: number
    price: number
    note?: string
}

export interface CartItem {
    menuItem: MenuItem
    quantity: number
    note?: string
    selectedAddons?: SelectedAddon[]
}

export interface Subscription {
    id: string
    shop_id: string
    plan: 'free' | 'pro' | 'enterprise'
    status: 'active' | 'pending' | 'expired' | 'cancelled'
    started_at: string
    expires_at?: string
    billing_cycle: 'monthly' | 'yearly'
    created_at: string
}

export interface Promotion {
    id: string
    shop_id: string
    code: string
    name: string
    type: 'percent' | 'fixed'
    value: number
    min_order?: number
    max_discount?: number
    usage_limit?: number
    used_count: number
    is_active: boolean
    starts_at?: string
    expires_at?: string
    created_at: string
}

export interface PaymentProof {
    id: string
    shop_id: string
    subscription_id?: string
    plan: string
    billing_cycle: string
    amount: number
    proof_url: string
    status: 'pending' | 'approved' | 'rejected'
    admin_note?: string
    created_at: string
    reviewed_at?: string
    // joined
    shop?: Shop
}

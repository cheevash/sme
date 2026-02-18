export function formatPrice(price: number): string {
    return new Intl.NumberFormat('th-TH', {
        style: 'currency',
        currency: 'THB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(price)
}

export function formatTime(dateString: string): string {
    return new Date(dateString).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
    })
}

export function formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    })
}

export function getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
        pending: 'รอรับออเดอร์',
        preparing: 'กำลังเตรียม',
        ready: 'พร้อมเสิร์ฟ',
        completed: 'เสร็จสิ้น',
        cancelled: 'ยกเลิก',
    }
    return labels[status] || status
}

export function getStatusColor(status: string): string {
    const colors: Record<string, string> = {
        pending: '#f59e0b',
        preparing: '#3b82f6',
        ready: '#10b981',
        completed: '#6b7280',
        cancelled: '#ef4444',
    }
    return colors[status] || '#6b7280'
}

export function cn(...classes: (string | undefined | false)[]): string {
    return classes.filter(Boolean).join(' ')
}

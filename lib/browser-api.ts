// Tie requests to the account that rendered the page, including stale tabs.
export async function fetchForAccount(accountId: string, input: string, init?: RequestInit) {
    const headers = new Headers(init?.headers)
    headers.set('X-Account-Id', accountId)
    const response = await fetch(input, { ...init, headers, cache: 'no-store' })
    if (response.status === 401) {
        window.location.replace('/login')
        throw new Error('Please sign in again')
    }
    return response
}

export function notifyAccountChange() {
    try {
        window.localStorage.setItem('gift-tracker-auth-change', crypto.randomUUID())
    } catch {
        // Account-bound requests still reject stale tabs if storage is disabled.
    }
}

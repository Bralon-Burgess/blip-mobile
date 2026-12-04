const API_URL = `${process.env.EXPO_PUBLIC_API_URL}/api/mobile`

export async function callBlipApi<T = any>(
  action: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ action, payload }),
  })
  return response.json()
}
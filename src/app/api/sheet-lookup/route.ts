import { NextRequest, NextResponse } from 'next/server'

const SHEET_TABS = ['T12/2026', 'T1/2027', 'T11/2026']

const getSheetUrl = (tab: string) =>
  `https://docs.google.com/spreadsheets/d/1lUjtwwZSu0Chc2YeBcx82oxsIRyvqNH78U5NzRFQEhE/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() || ''
  if (!q) {
    return NextResponse.json({ results: [] })
  }

  try {
    const responses = await Promise.all(
      SHEET_TABS.map((tab) => fetch(getSheetUrl(tab), { cache: 'no-store' }))
    )

    const qLower = q.toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    const results = []

    for (let t = 0; t < responses.length; t++) {
      const res = responses[t]
      if (!res.ok) continue
      const text = await res.text()
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i])
        const checkIn = cols[0] || ''
        const checkOut = cols[1] || ''
        const guestName = cols[2] || ''
        const phone = cols[4] || ''
        const room = cols[5] || ''
        const guestCount = cols[6] || ''
        const roomPrice = cols[7] || ''
        const deposit = cols[8] || ''
        const remaining = cols[10] || ''
        const notes = cols[15] || ''

        if (!guestName && !phone) continue

        const phoneDigits = phone.replace(/\D/g, '')
        const matchName = guestName.toLowerCase().includes(qLower)
        const matchPhone = qDigits.length >= 3 && phoneDigits.includes(qDigits)

        if (matchName || matchPhone) {
          results.push({
            checkIn,
            checkOut,
            guestName,
            phone,
            room,
            guestCount,
            roomPrice,
            deposit,
            remaining,
            notes,
          })
        }
      }
    }

    return NextResponse.json({ results: results.slice(0, 20) })
  } catch {
    return NextResponse.json({ error: 'Lỗi kết nối Google Sheets', results: [] }, { status: 500 })
  }
}
